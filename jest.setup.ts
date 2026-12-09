/// <reference types="node" />
// expo-crypto is a native module; tests use Node's implementation of the same v4 UUID.
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));
