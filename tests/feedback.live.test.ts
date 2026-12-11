import { describe, it, expect } from 'vitest';
import { AIService, FEEDBACK_MODEL } from '@/services/aiService';

// A real request to the model: it costs a few cents and needs a key, so it
// only runs on request (`npm run smoke:feedback`), never in the normal suite.
const live = process.env.RUN_LIVE_FEEDBACK === '1';

// Invented for this test; not a real applicant's essay.
const SAMPLE_ESSAY = `The first thing I learned at my grandmother's bakery was that bread does not care how you feel. I was eleven, and I had decided that kneading was beneath me. I wanted to decorate cakes, the work people photographed. My grandmother handed me a lump of dough and said nothing. Forty minutes later my forearms burned and the dough was still a sullen, sticky mass.

I came back every Saturday for six years. I learned to read dough by touch: the slack, wet feel of too much water, the tight resistance of flour that needs rest. I learned that the customers who arrived at 5:40 a.m. were nurses coming off night shift, and that Mrs. Okafor wanted her rolls slightly underbaked because her husband's teeth hurt.

When my grandmother's hands began to shake, she did not announce it. She simply started asking me to score the loaves. Scoring is the last cut before the oven, the part that decides how the bread opens. I ruined a full tray the first morning. She sold them anyway, at half price, with a sign that said "Apprentice Loaves."

I used to think expertise meant never making the half-price tray. Now I think it means putting up the sign. In chemistry lab last year, my group's titration failed three times, and I was the one who suggested we write down exactly what we did wrong before trying again. That page of mistakes became the most useful thing in our report.

I do not know yet whether I will study food science or chemistry or something I have not met. I do know how to show up at 5 a.m. for work nobody photographs, and how to label my own mistakes honestly enough that someone else can learn from them.`;

describe.skipIf(!live)('live review from the model', () => {
  it(
    'returns a formatted review well inside the request time limit',
    async () => {
      const words = AIService.countWords(SAMPLE_ESSAY);
      const started = Date.now();
      const feedback = await AIService.generateFeedback(
        'Discuss an accomplishment, event, or realization that sparked a period of personal growth and a new understanding of yourself or others.',
        SAMPLE_ESSAY,
        true,
        words,
        650
      );
      const seconds = (Date.now() - started) / 1000;

      console.log(`\n--- ${FEEDBACK_MODEL}: ${seconds.toFixed(1)}s, ${AIService.countWords(feedback)} words ---\n${feedback}\n`);

      expect(feedback).toMatch(/Overall Verdict/i);
      expect(feedback).toMatch(/Priority Improvements/i);
      expect(AIService.countWords(feedback)).toBeLessThan(1000);
      expect(seconds).toBeLessThan(40);
    },
    60_000
  );
});
