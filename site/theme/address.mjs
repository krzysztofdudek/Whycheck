// Where readers get the page of Whycheck. chrisdudek.com passes PATH and all below it on to the host of this folder, so every address in the page starts with it.
export const PATH = '/toolbox/whycheck';
// The documentation lies beside the page, in the same built folder, and is built on its own.
export const DOCS = `${PATH}/docs`;
export const HOME = `https://chrisdudek.com${PATH}`;
export const DOCS_HOME = `https://chrisdudek.com${DOCS}`;
