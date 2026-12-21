/* Thin glue between the Stillpoint firmware and the lab page.
 *
 * It contains no signal processing of its own. The page writes one ADC frame
 * into lab_adc(), calls lab_frame(), and reads back what the firmware computed:
 * the published outputs (rf_outputs_t), the detections handed to the tracker,
 * the tracker's tracks, each track's int8-network probabilities and fall
 * decision, the range-Doppler map the DSP left in its own buffer, and the last
 * 66-byte contract record of each track.
 *
 * The detections are copied on their way into rf_tracker_step: build.sh
 * compiles app.c with -Drf_tracker_step=lab_tracker_step, and lab_tracker_step
 * copies them and calls the real rf_tracker_step. app.c itself is not changed.
 *
 * Built by tools/stillpoint/build.sh from firmware/src of
 * github.com/techmiguel/stillpoint. */
#include <stdint.h>
#include <string.h>

#include "app.h"
#include "features_pack.h"
#include "nn.h"

#define EXPORT(name) __attribute__((export_name(#name)))

static rf_app_t app;
static rf_room_t room;
static rf_box_t zones[RF_APP_MAX_ZONES];
static int n_zones;
static rf_outputs_t out;
static int16_t adc[RF_N_RX * RF_N_CHIRPS * RF_N_SAMPLES];

static rf_det_t dets[RF_MAX_DETS + 16];
static int n_dets;

static uint8_t rec_id[RF_MAX_TRACKS];
static uint8_t rec[RF_MAX_TRACKS][RF_RECORD_SIZE];
static int n_rec;

/* state buffer read by the page; layout documented in assets/js/stillpoint-chain.js */
#define HDR 16
#define DET_W 10
#define TRK_W 32
#define BOX_W 4
static double st[HDR + (RF_MAX_DETS + 16) * DET_W + RF_MAX_TRACKS * TRK_W + RF_MAX_ZONES * BOX_W];

void lab_tracker_step(rf_tracker_t *tk, double t, const rf_det_t *d, int n)
{
    n_dets = n;
    memcpy(dets, d, sizeof(rf_det_t) * (size_t)n);
    rf_tracker_step(tk, t, d, n);
}

static void on_record(const uint8_t *r, void *ctx)
{
    (void)ctx;
    const uint8_t id = r[12];
    int slot = -1;
    for (int i = 0; i < n_rec; i++) {
        if (rec_id[i] == id) {
            slot = i;
        }
    }
    if (slot < 0 && n_rec < RF_MAX_TRACKS) {
        slot = n_rec++;
        rec_id[slot] = id;
    }
    if (slot >= 0) {
        memcpy(rec[slot], r, RF_RECORD_SIZE);
    }
}

EXPORT(lab_room)
void lab_room(float mount_h, float x_min, float x_max, float y_min, float y_max)
{
    memset(&room, 0, sizeof(room));
    room.mount_h = mount_h;
    room.x_min = x_min;
    room.x_max = x_max;
    room.y_min = y_min;
    room.y_max = y_max;
    n_zones = 0;
}

EXPORT(lab_add_box)
int lab_add_box(int kind, float x0, float x1, float y0, float y1) /* 0 exit, 1 exclusion, 2 zone */
{
    const rf_box_t b = {x0, x1, y0, y1};
    if (kind == 0 && room.n_exits < RF_MAX_ZONES) {
        room.exits[room.n_exits++] = b;
    } else if (kind == 1 && room.n_exclusions < RF_MAX_ZONES) {
        room.exclusions[room.n_exclusions++] = b;
    } else if (kind == 2 && n_zones < RF_APP_MAX_ZONES) {
        zones[n_zones++] = b;
    } else {
        return -1;
    }
    return 0;
}

EXPORT(lab_start)
int lab_start(void)
{
    n_dets = 0;
    n_rec = 0;
    memset(&out, 0, sizeof(out));
    const int r = rf_app_init(&app, &RF_RADAR_CFG_V1, &room, zones, n_zones);
    rf_app_set_record_cb(&app, on_record, 0);
    return r;
}

EXPORT(lab_adc) int16_t *lab_adc(void) { return adc; }
EXPORT(lab_state) double *lab_state(void) { return st; }
EXPORT(lab_rd) float *lab_rd(void) { return &app.dsp.P[0][0]; }
EXPORT(lab_record) const uint8_t *lab_record(int i) { return rec[i]; }
EXPORT(lab_record_id) int lab_record_id(int i) { return i < n_rec ? rec_id[i] : -1; }
EXPORT(lab_n_records) int lab_n_records(void) { return n_rec; }
EXPORT(lab_model_hash) uint32_t lab_model_hash(void) { return rf_nn_model_hash(); }
EXPORT(lab_contract_hash) uint32_t lab_contract_hash(void) { return RF_CONTRACT_HASH32; }
EXPORT(lab_k_min) int lab_k_min(void) { return app.dsp.k_min; }
EXPORT(lab_k_max) int lab_k_max(void) { return app.dsp.k_max; }
EXPORT(lab_range_res) float lab_range_res(void) { return app.dsp.range_res; }
EXPORT(lab_v_res) float lab_v_res(void) { return app.dsp.v_res; }

static const rf_track_slot_t *slot_of(uint8_t id)
{
    for (int i = 0; i < RF_MAX_TRACKS; i++) {
        if (app.slots[i].used && app.slots[i].id == id) {
            return &app.slots[i];
        }
    }
    return 0;
}

static const rf_person_t *person_of(uint8_t id)
{
    for (int i = 0; i < out.n_people; i++) {
        if (out.people[i].id == id) {
            return &out.people[i];
        }
    }
    return 0;
}

EXPORT(lab_frame)
int lab_frame(uint32_t t_ms)
{
    n_rec = 0; /* records of this frame only */
    rf_app_frame(&app, adc, t_ms, &out);

    const rf_tracker_t *tk = &app.tk;
    double *h = st;
    memset(st, 0, sizeof(st));
    h[0] = out.count;
    h[1] = out.occupied;
    h[2] = out.fall_alarm;
    h[3] = out.uncertain;
    h[4] = out.worst_fall;
    h[5] = out.n_people;
    h[6] = tk->n_proposed;
    h[7] = n_dets;
    h[8] = tk->n_tracks;
    for (int z = 0; z < RF_APP_MAX_ZONES; z++) {
        h[9 + z] = out.zone_occupied[z];
    }
    h[12] = app.n_frames;

    double *p = st + HDR;
    for (int i = 0; i < n_dets; i++, p += DET_W) {
        const rf_det_t *d = &dets[i];
        p[0] = d->x;
        p[1] = d->y;
        p[2] = d->z;
        p[3] = d->r;
        p[4] = d->vr;
        p[5] = d->power_db;
        p[6] = d->kind;
        p[7] = d->micro_db;
        p[8] = d->breath_hz;
        p[9] = d->breath_snr_db;
    }
    p = st + HDR + (RF_MAX_DETS + 16) * DET_W;
    for (int k = 0; k < tk->n_tracks; k++, p += TRK_W) {
        const rf_track_t *tr = &tk->tracks[k];
        p[0] = tr->id;
        p[1] = tr->state;
        p[2] = tr->confirmed;
        p[3] = tr->kx[0];
        p[4] = tr->kx[1];
        p[5] = tr->kx[2];
        p[6] = tr->kx[3];
        p[7] = tr->z_c;
        p[8] = tr->vz;
        p[9] = tr->has_breath;
        p[10] = tr->breath_hz;
        p[11] = tr->breath_snr;
        p[12] = tr->occluded;
        p[13] = tr->last_seen;
        p[14] = tr->last_move;
        const rf_track_slot_t *s = slot_of(tr->id);
        if (s) {
            p[15] = 1;
            p[16] = s->n;
            p[17] = s->has_result;
            p[18] = s->probs[0];
            p[19] = s->probs[1];
            p[20] = s->probs[2];
            p[21] = s->probs[3];
            p[22] = s->posture;
            p[23] = s->conf;
            p[24] = s->dec.fall;
            p[25] = s->dec.t_susp_ms;
            p[26] = s->dec.has_t_up ? (double)s->dec.t_up_ms : -1.0;
        }
        const rf_person_t *q = person_of(tr->id);
        if (q) {
            p[27] = 1;
            p[28] = q->posture;
            p[29] = q->fall;
            p[30] = q->evaluated;
            p[31] = q->confidence;
        }
    }
    p = st + HDR + (RF_MAX_DETS + 16) * DET_W + RF_MAX_TRACKS * TRK_W;
    for (int i = 0; i < tk->n_proposed; i++, p += BOX_W) {
        p[0] = tk->proposed_exclusions[i].x0;
        p[1] = tk->proposed_exclusions[i].x1;
        p[2] = tk->proposed_exclusions[i].y0;
        p[3] = tk->proposed_exclusions[i].y1;
    }
    return out.count;
}
