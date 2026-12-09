import definition from "./definition.json" with {type:"json"};
import {createTidehalberdDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createTidehalberdDescriptor(definition),hostRequirements:[]});
