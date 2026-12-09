import definition from "./definition.json" with {type:"json"};
import {createMoonmirrorDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createMoonmirrorDescriptor(definition),hostRequirements:[]});
