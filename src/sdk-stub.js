// The browser build never calls the AI API; this stands in for the SDK so it isn't bundled.
export default class Anthropic {
  constructor() { throw new Error('Live AI is not available in the browser demo'); }
}
