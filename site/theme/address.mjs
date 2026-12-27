// Where readers get the page of Whycheck. chrisdudek.com passes PATH and all below it on to the host of this folder, so every address in the page starts with it.
export const PATH = '/toolbox/whycheck';
// The documentation lies beside the page, in the same built folder. Its first page is read without a slash at the end, like the page itself.
export const DOCS = `${PATH}/docs`;
export const HOME = `https://chrisdudek.com${PATH}`;
export const DOCS_HOME = `https://chrisdudek.com${DOCS}`;
