// Client-side Appwrite SDK instance.
// Public endpoint/project ID only — NEVER import node-appwrite or an API key here.
// This file is safe to bundle into the browser.

import { Client, Account } from "appwrite";

export function getClientAppwrite(): Client {
  const client = new Client();

  client
    .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT ?? "")
    .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID ?? "");

  return client;
}

export function getClientAccount(): Account {
  return new Account(getClientAppwrite());
}
