import definition from "./definition.json" with {type:"json"};
import {createDemonropeDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createDemonropeDescriptor(definition),hostRequirements:[]});
