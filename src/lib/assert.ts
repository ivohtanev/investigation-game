/**
 * Малък assertion helper за инварианти, които не бива да се случват.
 * Използва се вътрешно; потребителски грешки се обработват с диалози, не с assert.
 */
export function assert(condition: unknown, message = 'Assertion failed'): asserts condition {
  if (!condition) {
    throw new Error(message)
  }
}

/**
 * Изчерпателна проверка за discriminated unions в switch statements.
 * Ако се добави нов вариант и не се обработи, TypeScript ще върне грешка.
 */
export function assertNever(value: never, message = 'Unexpected value'): never {
  throw new Error(`${message}: ${JSON.stringify(value)}`)
}
