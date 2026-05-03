import NextAuth from "next-auth";
import { authConfig } from "./config";

const { handlers: authHandlers, auth: authMethod, signIn: signInMethod, signOut: signOutMethod } = NextAuth(authConfig);

export const handlers = authHandlers;
export const auth = authMethod;
export const signIn = signInMethod;
export const signOut = signOutMethod;
