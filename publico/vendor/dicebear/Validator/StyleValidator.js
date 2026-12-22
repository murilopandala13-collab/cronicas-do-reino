var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var _a, _StyleValidator_validateAliases, _StyleValidator_validateHides, _StyleValidator_validateComponentCycles, _StyleValidator_validateAnimations, _StyleValidator_visitElements, _StyleValidator_isAlias;
import { StyleValidationError } from '../Error/StyleValidationError.js';
import { Depth } from '../Utils/Depth.js';
import { StyleSchemaValidator } from './StyleSchemaValidator.js';
/**
 * Validates a style definition: the nesting depth, the `definition.json`
 * schema, and what the schema cannot express, namely that every alias points
 * at a base component, that no component renders itself and that keyframes
 * are listed in order. Throws a {@link StyleValidationError} on the first
 * check that fails.
 *
 * The package root runs it before a {@link Style} is built. The lite entry
 * skips it, as it skips every validator.
 */
export class StyleValidator {
    static validate(data) {
        if (Depth.exceeds(data)) {
            throw new StyleValidationError([{ message: Depth.MESSAGE }]);
        }
        StyleSchemaValidator.validate(data);
        const definition = data;
        __classPrivateFieldGet(_a, _a, "m", _StyleValidator_validateAliases).call(_a, definition);
        __classPrivateFieldGet(_a, _a, "m", _StyleValidator_validateHides).call(_a, definition);
        __classPrivateFieldGet(_a, _a, "m", _StyleValidator_validateComponentCycles).call(_a, definition);
        __classPrivateFieldGet(_a, _a, "m", _StyleValidator_validateAnimations).call(_a, definition);
    }
}
_a = StyleValidator, _StyleValidator_validateAliases = function _StyleValidator_validateAliases(definition) {
    const components = definition.components;
    if (!components) {
        return;
    }
    const errors = [];
    for (const [name, data] of Object.entries(components)) {
        if (!__classPrivateFieldGet(_a, _a, "m", _StyleValidator_isAlias).call(_a, data)) {
            continue;
        }
        const target = data.extends;
        // Own keys only: a plain lookup would find "constructor" or "toString"
        // on Object.prototype and take them for base components.
        const targetData = Object.prototype.hasOwnProperty.call(components, target)
            ? components[target]
            : undefined;
        if (!targetData) {
            errors.push({
                instancePath: `/components/${name}/extends`,
                message: `references unknown component "${target}"`,
            });
            continue;
        }
        if (__classPrivateFieldGet(_a, _a, "m", _StyleValidator_isAlias).call(_a, targetData)) {
            errors.push({
                instancePath: `/components/${name}/extends`,
                message: `references alias "${target}" — alias chains are not allowed`,
            });
        }
    }
    if (errors.length > 0) {
        throw new StyleValidationError(errors);
    }
}, _StyleValidator_validateHides = function _StyleValidator_validateHides(definition) {
    const components = definition.components;
    if (!components) {
        return;
    }
    const entries = Object.entries(components);
    const reach = (name) => __classPrivateFieldGet(_a, _a, "m", _StyleValidator_isAlias).call(_a, components[name])
        ? [name]
        : [
            name,
            ...entries
                .filter(([, data]) => __classPrivateFieldGet(_a, _a, "m", _StyleValidator_isAlias).call(_a, data) && data.extends === name)
                .map(([alias]) => alias),
        ];
    const uses = [];
    const errors = [];
    for (const [hider, data] of entries) {
        if (__classPrivateFieldGet(_a, _a, "m", _StyleValidator_isAlias).call(_a, data)) {
            continue;
        }
        for (const [variantName, variant] of Object.entries(data.variants)) {
            for (const [index, target] of (variant.hides ?? []).entries()) {
                const path = `/components/${hider}/variants/${variantName}/hides/${index}`;
                // Own keys only, as in #validateAliases.
                if (!Object.prototype.hasOwnProperty.call(components, target)) {
                    errors.push({
                        instancePath: path,
                        message: `references unknown component "${target}"`,
                    });
                }
                else {
                    uses.push({ path, hider, target });
                }
            }
        }
    }
    const hiding = new Set(uses.flatMap(({ hider }) => reach(hider)));
    const hidden = new Set(uses.flatMap(({ target }) => reach(target)));
    for (const { path, hider, target } of uses) {
        const own = reach(hider);
        const reached = reach(target);
        if (reached.some((name) => own.includes(name))) {
            errors.push({
                instancePath: path,
                message: `hides "${target}", a component of its own`,
            });
        }
        else if (reached.some((name) => hiding.has(name))) {
            errors.push({
                instancePath: path,
                message: `hides "${target}", which hides components itself — chains are not allowed`,
            });
        }
        else if (own.some((name) => hidden.has(name))) {
            errors.push({
                instancePath: path,
                message: `belongs to "${hider}", which is hidden itself — chains are not allowed`,
            });
        }
    }
    if (errors.length > 0) {
        throw new StyleValidationError(errors);
    }
}, _StyleValidator_validateComponentCycles = function _StyleValidator_validateComponentCycles(definition) {
    const components = definition.components;
    if (!components) {
        return;
    }
    const references = new Map();
    for (const [name, data] of Object.entries(components)) {
        if (__classPrivateFieldGet(_a, _a, "m", _StyleValidator_isAlias).call(_a, data)) {
            continue;
        }
        const found = [];
        const walk = (elements, path) => {
            elements.forEach((element, index) => {
                const elementPath = `${path}/${index}`;
                const referenced = element.name;
                if (element.type === 'component' && referenced !== undefined) {
                    const target = Object.prototype.hasOwnProperty.call(components, referenced)
                        ? components[referenced]
                        : undefined;
                    if (target) {
                        found.push({
                            name: referenced,
                            source: __classPrivateFieldGet(_a, _a, "m", _StyleValidator_isAlias).call(_a, target)
                                ? target.extends
                                : referenced,
                            path: elementPath,
                        });
                    }
                }
                if (element.children) {
                    walk(element.children, `${elementPath}/children`);
                }
            });
        };
        for (const [variantName, variant] of Object.entries(data.variants)) {
            walk(variant.elements, `/components/${name}/variants/${variantName}/elements`);
        }
        references.set(name, found);
    }
    // Depth-first search: a reference to a component that is still on the
    // stack closes a cycle. The depth is bounded by the number of components.
    const onStack = new Set();
    const done = new Set();
    const errors = [];
    const visit = (name) => {
        onStack.add(name);
        for (const reference of references.get(name) ?? []) {
            if (onStack.has(reference.source)) {
                errors.push({
                    instancePath: reference.path,
                    message: `references component "${reference.name}", which leads back to "${reference.source}" — component cycles are not allowed`,
                });
            }
            else if (!done.has(reference.source)) {
                visit(reference.source);
            }
        }
        onStack.delete(name);
        done.add(name);
    };
    for (const name of references.keys()) {
        if (!done.has(name)) {
            visit(name);
        }
    }
    if (errors.length > 0) {
        throw new StyleValidationError(errors);
    }
}, _StyleValidator_validateAnimations = function _StyleValidator_validateAnimations(definition) {
    const errors = [];
    __classPrivateFieldGet(_a, _a, "m", _StyleValidator_visitElements).call(_a, definition, (element, path) => {
        element.animations?.forEach((animation, animationIndex) => {
            for (const [trackName, track] of Object.entries(animation.tracks)) {
                const keyframes = track.keyframes;
                for (let i = 1; i < keyframes.length; i++) {
                    if (keyframes[i].at <= keyframes[i - 1].at) {
                        errors.push({
                            instancePath: `${path}/animations/${animationIndex}/tracks/${trackName}/keyframes/${i}/at`,
                            message: 'must be greater than the previous keyframe',
                        });
                    }
                }
            }
        });
    });
    if (errors.length > 0) {
        throw new StyleValidationError(errors);
    }
}, _StyleValidator_visitElements = function _StyleValidator_visitElements(definition, visit) {
    const walk = (elements, path) => {
        elements.forEach((element, index) => {
            const elementPath = `${path}/${index}`;
            visit(element, elementPath);
            if (element.children) {
                walk(element.children, `${elementPath}/children`);
            }
        });
    };
    walk(definition.canvas.elements, '/canvas/elements');
    for (const [name, component] of Object.entries(definition.components ?? {})) {
        if (__classPrivateFieldGet(_a, _a, "m", _StyleValidator_isAlias).call(_a, component)) {
            continue;
        }
        for (const [variantName, variant] of Object.entries(component.variants)) {
            walk(variant.elements, `/components/${name}/variants/${variantName}/elements`);
        }
    }
}, _StyleValidator_isAlias = function _StyleValidator_isAlias(data) {
    return 'extends' in data;
};
