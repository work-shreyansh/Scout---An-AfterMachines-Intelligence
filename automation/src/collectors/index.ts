import type { Collector } from "../types";
import { ashbyCollector } from "./ashby";
import { braveCollector } from "./brave";
import { greenhouseCollector } from "./greenhouse";
import { leverCollector } from "./lever";

export const collectors: Collector[] = [greenhouseCollector, ashbyCollector, leverCollector, braveCollector];
