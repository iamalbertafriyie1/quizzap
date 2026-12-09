// Server-side Appwrite SDK instance, using the private API key.
// This file must NEVER be imported from a Client Component or any code
// that ends up in the browser bundle — API routes and Server Components only.

import { Client, Databases, Users, Teams } from "node-appwrite";

export function getServerAppwrite(): Client {
  const client = new Client();

  client
    .setEndpoint(process.env.APPWRITE_ENDPOINT ?? "")
    .setProject(process.env.APPWRITE_PROJECT_ID ?? "")
    .setKey(process.env.APPWRITE_API_KEY ?? "");

  return client;
}

export function getServerDatabases(): Databases {
  return new Databases(getServerAppwrite());
}

export function getServerUsers(): Users {
  return new Users(getServerAppwrite());
}

export function getServerTeams(): Teams {
  return new Teams(getServerAppwrite());
}
