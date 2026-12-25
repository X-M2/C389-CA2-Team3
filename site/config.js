// The ONLY settings file. Nothing secret goes here: the chat webhook is a public URL by design.
window.CONFIG = {
  WEBHOOK_URL: 'https://agenticflows.tokencraze.org/webhook/eac42979-4ae5-4faa-b350-50ebb0510ce9/chat',   // from the Hub's "When a Message Arrives" node, Production URL
  REQUEST_TIMEOUT_MS: 60000,
  COLD_AFTER_MS: 5 * 60 * 1000,
};
