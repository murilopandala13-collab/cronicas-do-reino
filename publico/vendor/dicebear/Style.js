var __classPrivateFieldSet = (this && this.__classPrivateFieldSet) || function (receiver, state, value, kind, f) {
    if (kind === "m") throw new TypeError("Private method is not writable");
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a setter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot write private member to an object whose class did not declare it");
    return (kind === "a" ? f.call(receiver, value) : f ? f.value = value : state.set(receiver, value)), value;
};
var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var _Style_instances, _a, _Style_data, _Style_meta, _Style_canvas, _Style_components, _Style_hiders, _Style_colors, _Style_hasAnimations, _Style_animationNames, _Style_buildHiders, _Style_reachedBy, _Style_isAlias, _Style_visitElements;
import { Meta } from './Style/Meta.js';
import { Canvas } from './Style/Canvas.js';
import { Component } from './Style/Component.js';
import { Color } from './Style/Color.js';
/**
 * Lazily-decomposed wrapper around a style definition. Construction stores a
 * deep clone of the input so that later mutation of the source object cannot
 * leak into the rendered avatar. It validates nothing: the package root runs
 * {@link StyleValidator} first, the lite entry trusts its input.
 */
export class Style {
    constructor(data) {
        _Style_instances.add(this);
        _Style_data.set(this, void 0);
        _Style_meta.set(this, void 0);
        _Style_canvas.set(this, void 0);
        _Style_components.set(this, void 0);
        _Style_hiders.set(this, void 0);
        _Style_colors.set(this, void 0);
        _Style_hasAnimations.set(this, void 0);
        _Style_animationNames.set(this, void 0);
        __classPrivateFieldSet(this, _Style_data, structuredClone(data), "f");
    }
    /**
     * Returns the definition's `$id`, or `undefined` when not set.
     */
    id() {
        return __classPrivateFieldGet(this, _Style_data, "f").$id;
    }
    /**
     * Returns the definition's `$schema` URI, or `undefined` when not set.
     */
    schema() {
        return __classPrivateFieldGet(this, _Style_data, "f").$schema;
    }
    /**
     * Returns the definition's `$comment`, or `undefined` when not set.
     */
    comment() {
        return __classPrivateFieldGet(this, _Style_data, "f").$comment;
    }
    /**
     * Returns the {@link Meta} view, lazily constructed on first access.
     */
    meta() {
        __classPrivateFieldSet(this, _Style_meta, __classPrivateFieldGet(this, _Style_meta, "f") ?? new Meta(__classPrivateFieldGet(this, _Style_data, "f").meta ?? {}), "f");
        return __classPrivateFieldGet(this, _Style_meta, "f");
    }
    /**
     * Returns a deep clone of the root SVG attributes from the definition,
     * defaulting to an empty object.
     */
    attributes() {
        return structuredClone(__classPrivateFieldGet(this, _Style_data, "f").attributes ?? {});
    }
    /**
     * Returns a deep clone of the underlying definition.
     */
    definition() {
        return structuredClone(__classPrivateFieldGet(this, _Style_data, "f"));
    }
    /**
     * Returns the {@link Canvas} view, lazily constructed on first access.
     */
    canvas() {
        __classPrivateFieldSet(this, _Style_canvas, __classPrivateFieldGet(this, _Style_canvas, "f") ?? new Canvas(__classPrivateFieldGet(this, _Style_data, "f").canvas), "f");
        return __classPrivateFieldGet(this, _Style_canvas, "f");
    }
    /**
     * Returns a name → {@link Component} map for all defined components, built
     * lazily on first access.
     */
    components() {
        if (__classPrivateFieldGet(this, _Style_components, "f")) {
            return __classPrivateFieldGet(this, _Style_components, "f");
        }
        const entries = Object.entries(__classPrivateFieldGet(this, _Style_data, "f").components ?? {});
        const map = new Map();
        for (const [name, data] of entries) {
            if (!__classPrivateFieldGet(_a, _a, "m", _Style_isAlias).call(_a, data)) {
                map.set(name, new Component(name, data));
            }
        }
        for (const [name, data] of entries) {
            if (__classPrivateFieldGet(_a, _a, "m", _Style_isAlias).call(_a, data)) {
                map.set(name, new Component(name, data, map.get(data.extends)));
            }
        }
        __classPrivateFieldSet(this, _Style_components, map, "f");
        return __classPrivateFieldGet(this, _Style_components, "f");
    }
    /**
     * Returns the components that can hide the given one, each with the names
     * of its variants that do. A variant hides what its `hides` list names. The
     * name of a base component reaches its aliases too, the name of an alias
     * reaches only that alias. Aliases of a hiding component hide as well,
     * since they share its variants. The index is built once, on first access.
     */
    hidersOf(name) {
        __classPrivateFieldSet(this, _Style_hiders, __classPrivateFieldGet(this, _Style_hiders, "f") ?? __classPrivateFieldGet(this, _Style_instances, "m", _Style_buildHiders).call(this), "f");
        return __classPrivateFieldGet(this, _Style_hiders, "f").get(name) ?? [];
    }
    /**
     * Returns whether any element in the definition carries declarative
     * animations. Computed once and cached. Consumed by the options
     * descriptor to advertise the `animation` options only where they have an
     * effect.
     */
    hasAnimations() {
        if (__classPrivateFieldGet(this, _Style_hasAnimations, "f") === undefined) {
            let found = false;
            __classPrivateFieldGet(this, _Style_instances, "m", _Style_visitElements).call(this, (element) => {
                if (element.animations !== undefined && element.animations.length > 0) {
                    found = true;
                }
            });
            __classPrivateFieldSet(this, _Style_hasAnimations, found, "f");
        }
        return __classPrivateFieldGet(this, _Style_hasAnimations, "f");
    }
    /**
     * Returns the sorted distinct names of the definition's animation
     * timelines. Computed once and cached. Consumed by the options descriptor
     * so tooling can offer a switch, a speed and a delay per animation name.
     * Sorted so every port reports the same order regardless of how it walks
     * the definition.
     */
    animationNames() {
        if (__classPrivateFieldGet(this, _Style_animationNames, "f") === undefined) {
            const names = new Set();
            __classPrivateFieldGet(this, _Style_instances, "m", _Style_visitElements).call(this, (element) => {
                for (const animation of element.animations ?? []) {
                    if (animation.name !== undefined) {
                        names.add(animation.name);
                    }
                }
            });
            __classPrivateFieldSet(this, _Style_animationNames, Array.from(names).sort(), "f");
        }
        return __classPrivateFieldGet(this, _Style_animationNames, "f");
    }
    /**
     * Returns a name → {@link Color} map for all defined colors, built lazily
     * on first access.
     */
    colors() {
        __classPrivateFieldSet(this, _Style_colors, __classPrivateFieldGet(this, _Style_colors, "f") ?? new Map(Object.entries(__classPrivateFieldGet(this, _Style_data, "f").colors ?? {}).map(([name, data]) => [
            name,
            new Color(data),
        ])), "f");
        return __classPrivateFieldGet(this, _Style_colors, "f");
    }
}
_a = Style, _Style_data = new WeakMap(), _Style_meta = new WeakMap(), _Style_canvas = new WeakMap(), _Style_components = new WeakMap(), _Style_hiders = new WeakMap(), _Style_colors = new WeakMap(), _Style_hasAnimations = new WeakMap(), _Style_animationNames = new WeakMap(), _Style_instances = new WeakSet(), _Style_buildHiders = function _Style_buildHiders() {
    const index = new Map();
    for (const [hider, component] of this.components()) {
        for (const [variantName, variant] of component.variants()) {
            for (const target of variant.hides()) {
                for (const reached of __classPrivateFieldGet(this, _Style_instances, "m", _Style_reachedBy).call(this, target)) {
                    const byHider = index.get(reached) ?? new Map();
                    const variants = byHider.get(hider) ?? new Set();
                    variants.add(variantName);
                    byHider.set(hider, variants);
                    index.set(reached, byHider);
                }
            }
        }
    }
    return new Map([...index].map(([name, byHider]) => [
        name,
        [...byHider].map(([component, variants]) => ({ component, variants })),
    ]));
}, _Style_reachedBy = function _Style_reachedBy(target) {
    const components = this.components();
    const component = components.get(target);
    if (!component) {
        return [];
    }
    if (component.extendsName() !== undefined) {
        return [target];
    }
    return [...components]
        .filter(([name, entry]) => name === target || entry.extendsName() === target)
        .map(([name]) => name);
}, _Style_isAlias = function _Style_isAlias(data) {
    return 'extends' in data;
}, _Style_visitElements = function _Style_visitElements(visit) {
    const walk = (elements, path) => {
        elements.forEach((element, index) => {
            const elementPath = `${path}/${index}`;
            visit(element, elementPath);
            if (element.children) {
                walk(element.children, `${elementPath}/children`);
            }
        });
    };
    walk(__classPrivateFieldGet(this, _Style_data, "f").canvas.elements, '/canvas/elements');
    for (const [name, component] of Object.entries(__classPrivateFieldGet(this, _Style_data, "f").components ?? {})) {
        if (__classPrivateFieldGet(_a, _a, "m", _Style_isAlias).call(_a, component)) {
            continue;
        }
        for (const [variantName, variant] of Object.entries(component.variants)) {
            walk(variant.elements, `/components/${name}/variants/${variantName}/elements`);
        }
    }
};
