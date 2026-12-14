import assert from "node:assert/strict";
import {
  social,
  stills,
  compositionFrame,
  lightingPhase,
} from "./compositions.mjs";

for (const bank of [social, stills]) {
  assert.equal(bank.shots.length, 6);
  for (const [i, shot] of bank.shots.entries()) {
    const frame = (t) => compositionFrame(bank, shot, i, t);
    const start = frame(0);
    for (let j = 0; j < start.length; j++)
      assert(Math.abs(start[j] - frame(1)[j]) < 1e-9);
    if (bank === stills) {
      assert.deepEqual(frame(0.37), start);
      assert.equal(
        lightingPhase(bank, shot, 0.25),
        lightingPhase(bank, shot, 0.75),
      );
    } else {
      assert.notDeepEqual(frame(0.25), start);
      const locked = structuredClone(shot);
      locked[4] = 0;
      assert.deepEqual(compositionFrame(bank, locked, i, 0.33), shot[1]);
      for (let k = 0; k < 6; k++)
        assert(
          Math.abs(
            frame(0.0001)[k] - start[k] - (start[k] - frame(0.9999)[k]),
          ) < 1e-6,
        );
    }
  }
}
for (let j = 0; j < 60; j++) {
  const frame = compositionFrame(social, social.shots[0], 0, j / 60);
  assert.deepEqual(frame.slice(0, 4), [0, 0, 0, 106]);
}
console.log("12 compositions passed");
