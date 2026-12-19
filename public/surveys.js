// In-app research questions, in one place. The app shows each survey at a fixed
// moment in the journey and saves every answer with its survey id and version.
//
// Changing the wording of a question? Bump that survey's `version`, so answers
// to the old and new wording are never mixed in the results.
//
// Question types:
//   scale  - one choice on a numbered scale (min..max), with labels for the ends
//   choice - one choice from `options`
//   text   - optional free text
// `{name}` in any text is replaced with the match's name.

export const SURVEYS = {
  // Single Ease Question: how easy the swipe test was (task-level ease).
  seq: {
    version: 1,
    title: 'Quick question',
    questions: [
      {
        id: 'seq', type: 'scale', min: 1, max: 7, required: true,
        text: 'Overall, how difficult or easy was that to complete?',
        low: 'Very difficult', high: 'Very easy'
      }
    ]
  },

  // Core value question, asked before and after the comparison of one match.
  picture_before: {
    version: 1,
    questions: [
      {
        id: 'picture_before', type: 'scale', min: 1, max: 5, required: true,
        text: 'Before you look closer: how well can you picture living with {name}?',
        low: 'Not at all', high: 'Very well'
      }
    ]
  },
  picture_after: {
    version: 1,
    title: 'Now that you\u2019ve compared',
    questions: [
      {
        id: 'picture_after', type: 'scale', min: 1, max: 5, required: true,
        text: 'How well can you picture living with {name} now?',
        low: 'Not at all', high: 'Very well'
      },
      {
        id: 'learned', type: 'text',
        text: 'What did you learn about how {name} lives?'
      }
    ]
  },

  // Decision and satisfaction with the match.
  meet: {
    version: 1,
    title: 'Set up the meeting',
    questions: [
      {
        id: 'meet', type: 'choice', required: true,
        text: 'Would you meet {name} in person?',
        options: [['yes', 'Yes, let\u2019s meet'], ['maybe', 'Maybe'], ['no', 'No']]
      },
      {
        id: 'csat_match', type: 'scale', min: 1, max: 5, required: true,
        text: 'How satisfied are you with this match?',
        low: 'Very dissatisfied', high: 'Very satisfied'
      }
    ]
  },

  // End of journey: UMUX-Lite (2 items, 7-point agreement) and intent-based NPS.
  // NPS here is intent to recommend after one session; the real NPS belongs after move-in.
  end: {
    version: 1,
    title: 'About Cozi',
    intro: 'Two statements, then one last score.',
    questions: [
      {
        id: 'umux_capabilities', type: 'scale', min: 1, max: 7, required: true,
        text: 'Cozi\u2019s capabilities meet my requirements.',
        low: 'Strongly disagree', high: 'Strongly agree'
      },
      {
        id: 'umux_ease', type: 'scale', min: 1, max: 7, required: true,
        text: 'Cozi is easy to use.',
        low: 'Strongly disagree', high: 'Strongly agree'
      },
      {
        id: 'nps', type: 'scale', min: 0, max: 10, required: true,
        text: 'How likely are you to recommend Cozi to a friend looking for a flatmate?',
        low: 'Not at all likely', high: 'Extremely likely'
      },
      {
        id: 'nps_reason', type: 'text',
        text: 'What\u2019s the main reason for your score?'
      }
    ]
  },

  // Open questions, all optional.
  open: {
    version: 1,
    title: 'Anything else?',
    intro: 'All optional. A sentence is plenty.',
    questions: [
      { id: 'still_want', type: 'text', text: 'What did you still want to know about {name}?' },
      { id: 'uncomfortable', type: 'text', text: 'Was anything uncomfortable or confusing?' }
    ]
  }
};

// Scores used by the results summary. Kept here so the app, the Worker and
// the tests agree on the formulas.
export function umuxLite(capabilities, ease) {
  return (((capabilities - 1) + (ease - 1)) / 12) * 100;
}
// Common regression to a SUS-comparable score (Lewis, Utesch & Maher, 2013).
export function umuxLiteSus(capabilities, ease) {
  return 0.65 * umuxLite(capabilities, ease) + 22.9;
}
export function npsScore(scores) {
  if (!scores.length) return null;
  const promoters = scores.filter((s) => s >= 9).length;
  const detractors = scores.filter((s) => s <= 6).length;
  return Math.round(((promoters - detractors) / scores.length) * 100);
}
