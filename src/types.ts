/** Hono environment bindings for typed context access */
export interface AppEnv {
  Bindings: {
    RAPIDAPI_PROXY_SECRET: string;
  };
  Variables: {
    requestId: string;
    rapidApiUser?: string;
    rapidApiSubscription?: string;
  };
}
