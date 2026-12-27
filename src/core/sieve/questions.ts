export interface SieveQuestion {
  asks: string;
  yes: string;
  no: string;
}

export const CUT_SHORT: SieveQuestion = {
  asks: 'Does this last message of an agent only announce that a result or an answer will follow, without giving it?',
  yes: 'The message says that something was checked, counted or prepared and that the answer comes next, and the answer itself is not in it.',
  no: 'The message itself holds what the person needs: a result, an explanation, a question, a proposal, or word that something is done or still runs and has to be waited for.',
};
