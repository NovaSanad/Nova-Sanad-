Nova Sanad site FULL build v12 (conversational AI assistant): GSAP animations + AI assistant.
Needs Node 18+ (see SETUP.txt, Arabic). Put the OpenAI key in config.env, then: node server.js
Without a key, the chat runs a simple scripted conversation (idea, follow-ups, WhatsApp number, confirm).
Leads are saved to data/leads.jsonl, and the visitor gets a prefilled WhatsApp button (01060574015) at the end.
Optional auto-push: WA_PUSH_URL env/config (GET URL with {TEXT} and {PHONE}).
public/ = the site (index.html, data.json, ai-widget.js). No admin page, no credentials.

Chat order (v12): service chips -> budget chips -> idea/details tailored to service+budget -> WhatsApp number -> summary -> confirm -> lead saved (service, budget, idea, request, phone).
