export interface SieveQuestion {
  asks: string;
  yes: string;
  no: string;
}

// The same thing asked from many sides, about a sentence and the words it follows from. The weights in weights.ts are learnt for exactly these.
export const QUESTIONS: Readonly<Record<string, SieveQuestion>> = {
  adds0: {
    asks: 'Does the sentence decide anything that a person would have to be asked about, because the things it follows from neither say it nor imply it?',
    yes: 'At least one part has no ground: a new limit, exception, number or behaviour.',
    no: 'Every part is said or implied.',
  },
  adds1: {
    asks: 'Go through the sentence part by part. Is there a part for which no words in "from" can be pointed at?',
    yes: 'There is a part of the sentence with no words behind it, even a small one: an extra condition, exception, notification, rounding, proof, or date.',
    no: 'Behind every part of the sentence there are words in "from", or simple arithmetic on them.',
  },
  lost0: {
    asks: 'Is anything said in "from" as a rule missing from the sentence?',
    yes: 'At least one condition, exception, number or second rule from the words is not in the sentence.',
    no: 'Every rule in the words is also in the sentence.',
  },
  lost1: {
    asks: 'Go through the words in "from" piece by piece. Is there a condition, an exception or a second thing they ask for that a person who reads only the sentence would not know about?',
    yes: 'A person who reads only the sentence would miss something the words ask for.',
    no: 'A person who reads only the sentence knows everything the words ask for.',
  },
  against0: {
    asks: 'Would doing exactly what the sentence says break any of the things it follows from?',
    yes: 'Doing what the sentence says breaks at least one of them.',
    no: 'Doing what the sentence says breaks none of them.',
  },
  against1: {
    asks: 'Compare every number, unit, comparison (from, over, at least, less than) and every person or thing in the sentence with the words. Does one of them differ?',
    yes: 'At least one number, unit, side of a limit, or the person or thing it is about differs from the words.',
    no: 'All of them agree with the words.',
  },
  wider0: {
    asks: 'Does the sentence apply to more people, things or cases than the words speak of?',
    yes: 'It covers someone or something the words do not speak of.',
    no: 'It covers only what the words speak of.',
  },
  period0: {
    asks: 'Does the sentence limit itself to a date or a period that the words do not ask for as a condition of how the product behaves?',
    yes: 'It holds only from or until a date or season, and the words do not ask for this.',
    no: 'It has no such date, or the words themselves ask for exactly this period.',
  },
  same0: {
    asks: 'Is there a situation in which the words and the sentence lead to a different result?',
    yes: 'There is at least one situation with a different result.',
    no: 'In every situation the result is the same.',
  },
  edge0: {
    asks: 'For every limit number, take exactly that number. Do the words and the sentence put it on different sides?',
    yes: 'For at least one limit, the exact number belongs to one side in the words and to the other side in the sentence, as "from 80" against "over 80", or "up to 4" against "below 4".',
    no: 'Each exact limit number falls on the same side in both, or there is no limit number.',
  },
  edge1: {
    asks: 'Would somebody or something that stands exactly at a number named in the words be treated differently by the sentence?',
    yes: 'Yes, exactly at the number the result differs.',
    no: 'No, exactly at the number the result is the same.',
  },
  onlyReworded: {
    asks: 'Is the sentence nothing more than the words said in another way, possibly with a worked example or turned the other way round?',
    yes: 'Yes: whoever follows the sentence does in every case exactly what the words ask.',
    no: 'No: in some case following the sentence is not the same as following the words.',
  },
  arithmetic: {
    asks: 'Is every number in the sentence either in the words or a correct calculation from numbers in the words?',
    yes: 'Yes, or the sentence has no numbers.',
    no: 'No, at least one number is new or wrongly calculated.',
  },
  swapReader: {
    asks: 'Two workers: one has only the words, the other has only the sentence. Will a customer ever be treated differently by the two?',
    yes: 'Yes, in at least one situation.',
    no: 'No, never.',
  },
  eachQuote: {
    asks: 'Take each quote in "from" in turn. Is the rule of every single quote kept in the sentence?',
    yes: 'Yes, every quote is kept in full.',
    no: 'No, the rule of at least one quote, or a part of it, is gone or changed.',
  },
  extraWord: {
    asks: 'Is there a word or phrase in the sentence that could be crossed out so that the sentence would fit the words better?',
    yes: 'Yes, some phrase brings in something nobody said.',
    no: 'No, nothing should be crossed out.',
  },
  whoWhat: {
    asks: 'Does the sentence speak of exactly the same people and things as the words, neither more nor fewer?',
    yes: 'Yes, exactly the same.',
    no: 'No, it covers more or fewer.',
  },
  limitSide: {
    asks: 'For each limit, such as "from 5", "over 5", "up to 5", does the sentence put the number itself on the same side as the words do?',
    yes: 'Yes, or there is no limit.',
    no: 'No, for at least one limit the number itself is treated the other way.',
  },
  whenFrom: {
    asks: 'Does the sentence say from when or until when the rule holds, although the words do not?',
    yes: 'Yes.',
    no: 'No.',
  },
};

// Does a piece that was put aside as background say something after all?
export const TOLD: SieveQuestion = {
  asks: 'Is there anything in the fragment that somebody could later point at and say: but I told you?',
  yes: 'Yes, there is a claim or a wish about how things are to work.',
  no: 'No, there is nothing to hold anybody to.',
};

export const CUT_SHORT: SieveQuestion = {
  asks: 'Does this last message of an agent only announce that a result or an answer will follow, without giving it?',
  yes: 'The message says that something was checked, counted or prepared and that the answer comes next, and the answer itself is not in it.',
  no: 'The message itself holds what the person needs: a result, an explanation, a question, a proposal, or word that something is done or still runs and has to be waited for.',
};
