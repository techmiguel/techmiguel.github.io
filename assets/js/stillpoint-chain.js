/* Stillpoint lab: the firmware's processing chain, compiled to WebAssembly.
 *
 * chain.wasm is firmware/src of github.com/techmiguel/stillpoint (DSP, tracker,
 * int8 network, fail-safe decision, contract records, rf_app_frame) built by
 * tools/stillpoint/build.sh, plus tools/stillpoint/lab_api.c, which only copies
 * what the firmware computed into a buffer this file reads. It imports nothing.
 *
 * Layout of the state buffer (doubles), written by lab_frame():
 *   header [16]   count, occupied, fall_alarm, uncertain, worst_fall, n_people,
 *                 n_proposed, n_dets, n_tracks, zone[3], n_frames
 *   dets   [64 x 10]  x, y, z, r, vr, power_db, kind (0 move, 1 micro), micro_db, breath_hz, breath_snr_db
 *   tracks [16 x 32]  id, state, confirmed, x, y, vx, vy, z_c, vz, has_breath, breath_hz, breath_snr,
 *                     occluded, last_seen, last_move,
 *                     has_slot, window_n, has_result, p_stand, p_sit, p_lie, p_fall, posture, conf,
 *                     dec_fall, t_susp_ms, t_up_ms,
 *                     published, out_posture, out_fall, evaluated, out_conf
 *   boxes  [8 x 4]    learned interference zones x0, x1, y0, y1 */
(function (root) {
  'use strict';

  var HDR = 16, DET_W = 10, MAX_DETS = 64, TRK_W = 32, MAX_TRK = 16, BOX_W = 4;
  var N_ADC = 3 * 32 * 128, RECORD = 66;
  var STATE_NAMES = ['tentative', 'moving', 'still', 'occluded', 'interferer'];
  var POSTURE_NAMES = ['uncertain', 'standing', 'sitting', 'lying'];
  var FALL_NAMES = ['none', 'suspected', 'confirmed', 'uncertain'];

  function Chain(instance) {
    this.x = instance.exports;
    if (this.x._initialize) this.x._initialize();
  }

  Chain.load = function (bytesOrResponse) {
    var p;
    if (bytesOrResponse && typeof bytesOrResponse.arrayBuffer === 'function') {
      p = (WebAssembly.instantiateStreaming
        ? WebAssembly.instantiateStreaming(bytesOrResponse, {}).catch(function () {
          return bytesOrResponse.clone ? bytesOrResponse.clone().arrayBuffer().then(function (b) { return WebAssembly.instantiate(b, {}); }) : Promise.reject();
        })
        : bytesOrResponse.arrayBuffer().then(function (b) { return WebAssembly.instantiate(b, {}); }));
    } else {
      p = WebAssembly.instantiate(bytesOrResponse, {});
    }
    return p.then(function (r) { return new Chain(r.instance); });
  };

  // room: {mount_h, x_min, x_max, y_min, y_max, exits: [[x0,x1,y0,y1]], exclusions: [...]}, zones: [[x0,x1,y0,y1]]
  Chain.prototype.start = function (room, zones) {
    var x = this.x;
    x.lab_room(room.mount_h, room.x_min, room.x_max, room.y_min, room.y_max);
    (room.exits || []).forEach(function (b) { x.lab_add_box(0, b[0], b[1], b[2], b[3]); });
    (room.exclusions || []).forEach(function (b) { x.lab_add_box(1, b[0], b[1], b[2], b[3]); });
    (zones || []).forEach(function (b) { x.lab_add_box(2, b[0], b[1], b[2], b[3]); });
    var r = x.lab_start();
    if (r !== 0) throw new Error('rf_app_init rejected the configuration (' + r + ')');
    this.kMin = x.lab_k_min(); this.kMax = x.lab_k_max();
    this.rangeRes = x.lab_range_res(); this.vRes = x.lab_v_res();
    this.modelHash = x.lab_model_hash() >>> 0;
    this.contractHash = x.lab_contract_hash() >>> 0;
    return this;
  };

  Chain.prototype.adcView = function () { return new Int16Array(this.x.memory.buffer, this.x.lab_adc(), N_ADC); };

  // One radar frame through rf_app_frame. Returns what the firmware computed.
  Chain.prototype.frame = function (adc, tMs) {
    var x = this.x;
    this.adcView().set(adc);
    x.lab_frame(tMs >>> 0);
    var S = new Float64Array(x.memory.buffer, x.lab_state(), HDR + MAX_DETS * DET_W + MAX_TRK * TRK_W + 8 * BOX_W);
    var o = {
      count: S[0], occupied: !!S[1], fallAlarm: !!S[2], uncertain: !!S[3], worstFall: S[4],
      zones: [!!S[9], !!S[10], !!S[11]], nFrames: S[12], dets: [], tracks: [], people: [], learned: []
    };
    var i, p;
    for (i = 0; i < S[7]; i++) {
      p = HDR + i * DET_W;
      o.dets.push({ x: S[p], y: S[p + 1], z: S[p + 2], r: S[p + 3], vr: S[p + 4], power: S[p + 5], micro: S[p + 6] === 1,
        breathHz: S[p + 8], breathSnr: S[p + 9] });
    }
    for (i = 0; i < S[8]; i++) {
      p = HDR + MAX_DETS * DET_W + i * TRK_W;
      var t = {
        id: S[p], state: S[p + 1], stateName: STATE_NAMES[S[p + 1]], confirmed: !!S[p + 2],
        x: S[p + 3], y: S[p + 4], vx: S[p + 5], vy: S[p + 6], z: S[p + 7], vz: S[p + 8],
        hasBreath: !!S[p + 9], breathHz: S[p + 10], breathSnr: S[p + 11], occluded: !!S[p + 12],
        lastSeen: S[p + 13], lastMove: S[p + 14],
        window: S[p + 15] ? S[p + 16] : 0, hasResult: !!S[p + 17],
        probs: [S[p + 18], S[p + 19], S[p + 20], S[p + 21]],
        decFall: S[p + 24], tSuspMs: S[p + 25], tUpMs: S[p + 26],
        published: !!S[p + 27], posture: S[p + 28], fall: S[p + 29], evaluated: !!S[p + 30], conf: S[p + 31]
      };
      o.tracks.push(t);
      if (t.published) o.people.push(t);
    }
    for (i = 0; i < S[6]; i++) {
      p = HDR + MAX_DETS * DET_W + MAX_TRK * TRK_W + i * BOX_W;
      o.learned.push([S[p], S[p + 1], S[p + 2], S[p + 3]]);
    }
    return o;
  };

  // Range-Doppler power map the DSP left in its buffer: [32 Doppler][64 range], fftshifted
  Chain.prototype.rangeDoppler = function () { return new Float32Array(this.x.memory.buffer, this.x.lab_rd(), 32 * 64); };

  // 66-byte contract records emitted in the last frame, in track order
  Chain.prototype.records = function () {
    var x = this.x, out = [];
    for (var i = 0; i < x.lab_n_records(); i++) {
      out.push({ id: x.lab_record_id(i), bytes: new Uint8Array(x.memory.buffer, x.lab_record(i), RECORD).slice() });
    }
    return out;
  };

  var api = { Chain: Chain, STATE_NAMES: STATE_NAMES, POSTURE_NAMES: POSTURE_NAMES, FALL_NAMES: FALL_NAMES, RECORD: RECORD };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StillpointChain = api;
})(this);
