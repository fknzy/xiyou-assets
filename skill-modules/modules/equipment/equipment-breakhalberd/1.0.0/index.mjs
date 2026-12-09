import definition from "./definition.json" with {type:"json"};
import {createBreakhalberdDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createBreakhalberdDescriptor(definition),hostRequirements:[]});
