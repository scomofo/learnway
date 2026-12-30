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

## Quantum courses

1. Search for **quantum** at beginner level. Open **Introduction to Quantum Physics**. The first metal releases electrons at 530 nm and holds them at 540 nm. In lesson five, the transition from level 3 to 2 produces a 656 nm photon. It should fall short of the same threshold.
2. In **Introduction to Quantum Computing**, run 100 shots at 60°. Check that the model distinguishes the predicted 25% chance of a 1 from the 23 ones in its fixed sample.
3. In lesson four, open **Read** and find **Build your own circuit**. Add H on A and H on B. The matching outcomes should each have 50% probability. Choose **Restore Bell pair**, add Z on A and then add both H gates. Now only the mismatches should be possible. Switch to **Slides** and back, then check **Undo** and **Clear**.
4. Follow the gate sequence in lesson five for table 01. Check that the first bit always reads 1. In the last model, a 10% independent readout error should give a 2.8% majority error. At 50% the two rates should match.

## Read-alongs

Check that both titles appear beneath search. Select a course level and search for **novel read along courses**. Both titles should still appear.

1. Search for Powers. Open the book and choose **Set my place**. Start at chapter 13. Check that the refresher is closed and that only the reading prompt appears.
2. Write a note and reopen the book after a reload. The chapter and note should be intact. Open its discussion, try a question and add a reflection. Go back to the prompt and download the journal. Only the earlier note should be present.
3. Open Nasrallah’s book. Start with the preface. Verify that its notes and bookmark are independent of the Powers guide.
4. Before the first stop, the map and timeline should be empty. Complete the reading. Check that the map links people in both directions, the selector changes focus and the timeline includes a source for its first date.
5. In **My words**, save a suggestion, add your own term and review both cards. The word list should stay hidden while reviewing. Change a definition in the next discussion, go back and check the journal contains only the earlier definition.
6. Run `node scripts/read-along-acceptance.mjs` for both books at desktop and phone widths, including every stop, storage failure and journal downloads.

## Practice and feedback

1. Open **Everyday Probability → Lesson guide**. Choose the second lesson, write an answer from memory and open the hint. The answer should stay hidden. Choose **Practise lesson 2** and check that focus moves to the first question of that lesson.
2. Miss two questions in different lessons and answer the rest correctly. Choose **Practise missed**. Only the two missed questions should appear, with their choices hidden. Get one right and try another round. Only the remaining question should reappear. Returning to the original quiz should show the original four correct answers.
3. Open the final challenge, explain which parcels count and check your reasoning against the example. Reopen the course after reloading. Both written responses should be intact. Export Markdown and check that the answers appear at the end and your private writing stays out of the file.
4. Hide the key points on **Slides** and open one slide’s notes. Follow its lesson link. On **Mind map**, hide explanations and check that topic labels remain available. In **Audio**, hide replies and start playback. At the first pause reveal the next reply and check playback resumes. Stop at a later pause and verify that revealing a reply no longer resumes playback.
5. Mark two cards **Need Practice** and start a practice round. Rate the first card, switch to Read and return to Flashcards. The second card should be waiting. Finish the round and verify the number still marked for practice.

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

Run `node --test` and the six browser scripts listed in the
[README](README.md#regression-checks). Browser checks use headless Chromium
with isolated storage. Generation tests use mocked Gemini replies.
