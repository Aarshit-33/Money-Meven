import { useId, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { useController } from 'react-hook-form';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { Eye, EyeOff } from 'lucide-react';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { toDay } from '@/lib/validation';

interface BaseProps<T extends FieldValues> {
    control: Control<T>;
    name: FieldPath<T>;
    label: string;
    description?: ReactNode;
}

/** Joins a label, help text and error message to an input, for the eye and for screen readers. */
function useFormField<T extends FieldValues>({ control, name, label, description }: BaseProps<T>) {
    const id = useId();
    const { field, fieldState } = useController({ control, name });
    const error = fieldState.error?.message;
    const describedBy = [description && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
    return {
        inputProps: { ...field, id, 'aria-invalid': fieldState.invalid, 'aria-describedby': describedBy },
        wrap: (input: ReactNode) => (
            <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={id}>{label}</FieldLabel>
                {input}
                {description && <FieldDescription id={`${id}-help`}>{description}</FieldDescription>}
                {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
            </Field>
        ),
    };
}

type InputProps = Omit<ComponentProps<'input'>, 'name' | 'defaultValue'>;

export function TextField<T extends FieldValues>({ control, name, label, description, ...props }: BaseProps<T> & InputProps) {
    const { inputProps, wrap } = useFormField({ control, name, label, description });
    return wrap(<Input {...props} {...inputProps} />);
}

export function AmountField<T extends FieldValues>({ control, name, label, description, currency = 'INR', ...props }: BaseProps<T> & InputProps & { currency?: string }) {
    const { inputProps, wrap } = useFormField({ control, name, label, description });
    const symbol = new Intl.NumberFormat('en-IN', { style: 'currency', currency }).formatToParts(0).find((part) => part.type === 'currency')?.value;
    return wrap(
        <InputGroup className="bg-card">
            <InputGroupAddon>{symbol}</InputGroupAddon>
            {/* A text box with a number keyboard. type="number" changes the amount when you scroll and refuses "1,500". */}
            <InputGroupInput inputMode="decimal" autoComplete="off" placeholder="0.00" {...props} {...inputProps} />
        </InputGroup>,
    );
}

/** Uses the phone's own calendar. Days after today can't be chosen. */
export function DateField<T extends FieldValues>(props: BaseProps<T>) {
    return <TextField type="date" min="2000-01-01" max={toDay()} {...props} />;
}

export function PasswordField<T extends FieldValues>({ control, name, label, description, ...props }: BaseProps<T> & InputProps) {
    const { inputProps, wrap } = useFormField({ control, name, label, description });
    const [visible, setVisible] = useState(false);
    return wrap(
        <InputGroup className="bg-card">
            <InputGroupInput {...props} {...inputProps} type={visible ? 'text' : 'password'} />
            <InputGroupAddon align="inline-end">
                <InputGroupButton
                    size="icon-sm"
                    className="size-9 pointer-fine:size-7"
                    aria-label={visible ? 'Hide password' : 'Show password'}
                    onClick={() => setVisible(!visible)}
                >
                    {visible ? <EyeOff /> : <Eye />}
                </InputGroupButton>
            </InputGroupAddon>
        </InputGroup>,
    );
}

export interface Option {
    value: string;
    label: string;
}

/** Uses the phone's own picker, which is the easiest one to use with a thumb. */
export function SelectField<T extends FieldValues>({ control, name, label, description, options, placeholder, ...props }:
    BaseProps<T> & Omit<ComponentProps<typeof NativeSelect>, 'name'> & { options: Option[]; placeholder?: string }) {
    const { inputProps, wrap } = useFormField({ control, name, label, description });
    return wrap(
        <NativeSelect {...props} {...inputProps}>
            {placeholder !== undefined && <NativeSelectOption value="">{placeholder}</NativeSelectOption>}
            {options.map((option) => <NativeSelectOption key={option.value} value={option.value}>{option.label}</NativeSelectOption>)}
        </NativeSelect>,
    );
}
