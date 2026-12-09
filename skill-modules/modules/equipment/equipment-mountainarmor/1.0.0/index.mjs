import definition from "./definition.json" with {type:"json"};
import {createMountainarmorDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createMountainarmorDescriptor(definition),hostRequirements:[]});
