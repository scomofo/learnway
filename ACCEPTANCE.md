# Learnway acceptance checks

Run `node serve.mjs` from the checkout and visit http://localhost:8130.
The renderer, original course text, diagrams and models ship in this repository.
The October 2026 recovery scripts are obsolete. The old restore command has
been retired because it could overwrite newer lessons and the local renderer.

## Interactive lessons

1. From Library, open **Interactive models → Explore all**. Select **Inside an accretion disk**.
2. Play, pause and drag the timeline backward. Check that the gas parcel follows the path and that no other illustration moves. Set angular momentum lost to zero and replay. The radius should stay constant.
3. Select **Show diagram** and then **Show model**. Confirm the original reference and its own caption remain available. Enlarge the model, zoom to 200%, pan the picture and close it. Keyboard focus should return to Enlarge.
4. In **Race two pistons**, set 12 L/min. At the five-second model endpoint, the 20 cm² piston should have travelled 50 cm and the 40 cm² piston 25 cm.
5. Check **Where braking energy goes** at 60% recovery. The car should stop with about 0.029 kWh stored. The **Move the offbeat** and **Follow a two-bar melody** models demonstrate timing visually without playing audio.
6. Try **Slides**, then **Flashcards**. In **The Life & Death of Stars**, flip card 3, choose Next, go back, flip it again and choose Mastered. The controls should stay clear of both faces. Mastering the entire deck should give 38/38.
7. Repeat with a narrow viewport and reduced motion. Players start paused. Looping requires an explicit choice. A phone browser and audible speech require separate manual checks.

## Storage and recovery

Use a disposable browser profile for storage tests. Open the sample and a saved
copy with the same topic and creation time. Only the saved copy should offer
Delete. Open a saved card while another tab inserts a different item. The
original card should still open the displayed course.

The Node regression suite simulates a failed write after a complete generation.
The course stays available under **Unsaved in this tab**. Export JSON or use
**Retry save** after restoring storage. Saving again must reuse the finished
result without any new Gemini calls. Reloading or closing the tab loses
unsaved results.

## Automated verification

Run `node --test` and the four browser scripts listed in the
[README](README.md#regression-checks). Browser checks use headless Chromium
with isolated storage. Generation tests use mocked Gemini replies.
