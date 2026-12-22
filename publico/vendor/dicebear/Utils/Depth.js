var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var _a, _Depth_exceeds;
/**
 * The nesting limit for style definitions and options.
 *
 * A port may turn down a value nested deeper than {@link Depth.MAX} levels
 * before it runs the schema, and some must: their schema validators run out of
 * stack on a few thousand levels. Every port applies the same limit, so a
 * definition renders in all of them or in none. Valid options nest two levels
 * and the deepest style definition uses less than a quarter of the limit.
 */
export class Depth {
    /**
     * Returns whether `value` nests objects and arrays deeper than
     * {@link Depth.MAX} levels. A value that contains itself does.
     */
    static exceeds(value) {
        return __classPrivateFieldGet(_a, _a, "m", _Depth_exceeds).call(_a, value, 1, new Map());
    }
}
_a = Depth, _Depth_exceeds = function _Depth_exceeds(value, depth, checked) {
    if (value === null || typeof value !== 'object') {
        return false;
    }
    if (depth > _a.MAX) {
        return true;
    }
    if ((checked.get(value) ?? 0) >= depth) {
        return false;
    }
    checked.set(value, depth);
    const items = Array.isArray(value) ? value : Object.values(value);
    return items.some((item) => __classPrivateFieldGet(_a, _a, "m", _Depth_exceeds).call(_a, item, depth + 1, checked));
};
/**
 * How many levels of objects and arrays a value may nest, counting the value
 * itself as the first.
 */
Depth.MAX = 64;
/**
 * What a validator reports when {@link Depth.exceeds} holds.
 */
Depth.MESSAGE = `nesting is deeper than the ${_a.MAX} levels this port reads`;
