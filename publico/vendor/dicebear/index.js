import { Style as StyleBase } from './Style.js';
import { Avatar as AvatarBase } from './Avatar.js';
import { StyleValidator } from './Validator/StyleValidator.js';
import { OptionsValidator } from './Validator/OptionsValidator.js';
/**
 * A style whose definition passes {@link StyleValidator} before it is parsed.
 * `@dicebear/core/lite` exports the same class without the validation, for
 * definitions that come from your own code.
 */
export class Style extends StyleBase {
    constructor(data) {
        StyleValidator.validate(data);
        super(data);
    }
}
/**
 * An avatar whose options pass {@link OptionsValidator} before it renders.
 * `@dicebear/core/lite` exports the same class without the validation, for
 * options that come from your own code.
 */
export class Avatar extends AvatarBase {
    constructor(style, optionsInput) {
        OptionsValidator.validate(optionsInput);
        super(style, optionsInput);
    }
}
export { OptionsDescriptor } from './OptionsDescriptor.js';
export { ValidationError } from './Error/ValidationError.js';
export { StyleValidationError } from './Error/StyleValidationError.js';
export { OptionsValidationError } from './Error/OptionsValidationError.js';
export { CircularColorReferenceError } from './Error/CircularColorReferenceError.js';
