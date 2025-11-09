import { createContext } from "react";
import { EnvironmentVariables } from "./types";

export const EnvContext = createContext<EnvironmentVariables | null>(null)
