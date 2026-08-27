import type { Collector } from "../types";
import { ashbyCollector } from "./ashby";
import { greenhouseCollector } from "./greenhouse";
import { leverCollector } from "./lever";
import { searchCollector } from "./search";

export const collectors: Collector[] = [greenhouseCollector, ashbyCollector, leverCollector, searchCollector];
