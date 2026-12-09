import definition from "./definition.json" with {type:"json"};
import {createReboundarmorDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createReboundarmorDescriptor(definition),hostRequirements:[]});
