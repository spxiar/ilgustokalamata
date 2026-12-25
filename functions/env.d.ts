export interface SendEmailBinding {
  send(message: unknown): Promise<void>;
}

export interface ContactEnv {
  SEND_EMAIL?: SendEmailBinding;
  CONTACT_FROM_EMAIL?: string;
  CONTACT_TO_EMAIL?: string;
  ALLOWED_ORIGIN?: string;
}

export interface PagesFunctionContext<Env = ContactEnv> {
  request: Request;
  env: Env;
  waitUntil(promise: Promise<unknown>): void;
}
