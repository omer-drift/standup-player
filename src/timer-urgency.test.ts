import { describe, expect, it } from "vitest";
import {
  OVERTIME_ALARM_AFTER_SEC,
  OVERTIME_SHAKE_AFTER_SEC,
  OVERTIME_SHAME_AFTER_SEC,
  overtimeAlarmActive,
  overtimeShakeActive,
  overtimeShameActive,
  soundEventKey,
  soundEventsBetween,
  urgencyVisual,
} from "./lib/timerUrgency";

describe("urgencyVisual", () => {
  it("is none above 20s and in overtime", () => {
    expect(urgencyVisual(21)).toBe("none");
    expect(urgencyVisual(60)).toBe("none");
    expect(urgencyVisual(0)).toBe("none");
    expect(urgencyVisual(-1)).toBe("none");
  });

  it("warns from 20 down through 6", () => {
    expect(urgencyVisual(20)).toBe("warn");
    expect(urgencyVisual(6)).toBe("warn");
  });

  it("goes critical for the final 5 seconds", () => {
    expect(urgencyVisual(5)).toBe("critical");
    expect(urgencyVisual(1)).toBe("critical");
  });
});

describe("overtimeAlarmActive", () => {
  it("stays off until 30s past deadline", () => {
    expect(OVERTIME_ALARM_AFTER_SEC).toBe(30);
    expect(overtimeAlarmActive(1)).toBe(false);
    expect(overtimeAlarmActive(0)).toBe(false);
    expect(overtimeAlarmActive(-29)).toBe(false);
  });

  it("turns on from +30s overtime onward", () => {
    expect(overtimeAlarmActive(-30)).toBe(true);
    expect(overtimeAlarmActive(-31)).toBe(true);
    expect(overtimeAlarmActive(-120)).toBe(true);
  });
});

describe("overtimeShakeActive", () => {
  it("stays off while time remains", () => {
    expect(OVERTIME_SHAKE_AFTER_SEC).toBe(0);
    expect(overtimeShakeActive(1)).toBe(false);
    expect(overtimeShakeActive(60)).toBe(false);
  });

  it("turns on as soon as overtime starts (remaining ≤ 0)", () => {
    expect(overtimeShakeActive(0)).toBe(true);
    expect(overtimeShakeActive(-1)).toBe(true);
    expect(overtimeShakeActive(-30)).toBe(true);
    expect(overtimeShakeActive(-60)).toBe(true);
  });
});

describe("overtimeShameActive", () => {
  it("stays off until 60s past deadline", () => {
    expect(OVERTIME_SHAME_AFTER_SEC).toBe(60);
    expect(overtimeShameActive(1)).toBe(false);
    expect(overtimeShameActive(0)).toBe(false);
    expect(overtimeShameActive(-30)).toBe(false);
    expect(overtimeShameActive(-59)).toBe(false);
  });

  it("turns on from +60s overtime onward", () => {
    expect(overtimeShameActive(-60)).toBe(true);
    expect(overtimeShameActive(-61)).toBe(true);
    expect(overtimeShameActive(-180)).toBe(true);
  });
});

describe("soundEventsBetween", () => {
  it("returns nothing when time resets or stays put", () => {
    expect(soundEventsBetween(10, 60)).toEqual([]);
    expect(soundEventsBetween(10, 10)).toEqual([]);
  });

  it("fires a ping when crossing 20", () => {
    expect(soundEventsBetween(21, 20)).toEqual([{ kind: "ping", value: 20 }]);
    expect(soundEventsBetween(20, 19)).toEqual([]);
  });

  it("fires a ping when crossing 10", () => {
    expect(soundEventsBetween(11, 10)).toEqual([{ kind: "ping", value: 10 }]);
    expect(soundEventsBetween(10, 9)).toEqual([]);
  });

  it("fires countdown cues for 5…1", () => {
    expect(soundEventsBetween(6, 5)).toEqual([{ kind: "countdown", value: 5 }]);
    expect(soundEventsBetween(2, 1)).toEqual([{ kind: "countdown", value: 1 }]);
  });

  it("fires a gong at zero", () => {
    expect(soundEventsBetween(1, 0)).toEqual([{ kind: "gong" }]);
  });

  it("fires a boo each extra minute past the deadline", () => {
    expect(soundEventsBetween(-59, -60)).toEqual([{ kind: "boo", value: 1 }]);
    expect(soundEventsBetween(-119, -120)).toEqual([{ kind: "boo", value: 2 }]);
    expect(soundEventsBetween(-60, -61)).toEqual([]);
  });

  it("can catch multiple crossings if the clock jumps", () => {
    expect(soundEventsBetween(21, 4)).toEqual([
      { kind: "ping", value: 20 },
      { kind: "ping", value: 10 },
      { kind: "countdown", value: 5 },
      { kind: "countdown", value: 4 },
    ]);
    expect(soundEventsBetween(1, -60)).toEqual([
      { kind: "gong" },
      { kind: "boo", value: 1 },
    ]);
  });

  it("builds stable event keys", () => {
    expect(soundEventKey({ kind: "ping", value: 20 })).toBe("ping:20");
    expect(soundEventKey({ kind: "ping", value: 10 })).toBe("ping:10");
    expect(soundEventKey({ kind: "countdown", value: 3 })).toBe("countdown:3");
    expect(soundEventKey({ kind: "gong" })).toBe("gong");
    expect(soundEventKey({ kind: "boo", value: 2 })).toBe("boo:2");
  });
});
