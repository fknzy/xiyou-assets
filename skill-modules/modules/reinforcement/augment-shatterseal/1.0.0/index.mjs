import definition from "./definition.json" with {type:"json"};
import {createShredDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze(createShredDescriptor(definition));
