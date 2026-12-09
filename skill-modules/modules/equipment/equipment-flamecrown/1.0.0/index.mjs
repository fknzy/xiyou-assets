import definition from "./definition.json" with {type:"json"};
import {createFlamecrownDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createFlamecrownDescriptor(definition),hostRequirements:[]});
