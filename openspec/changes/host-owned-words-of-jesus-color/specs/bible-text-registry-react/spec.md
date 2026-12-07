## ADDED Requirements

### Requirement: Host-controlled words-of-Jesus color

The registry SHALL preserve its default red fallback and allow hosts to opt into inherited text color using `--bible-words-of-jesus: currentColor`. Hosts SHALL be able to apply their own conditional `.wj` color without application-specific selectors in the registry. Color choice SHALL NOT change markup, visible text, or UTF-16 offsets.

#### Scenario: Inherited and host color

- **WHEN** a host sets the variable to `currentColor` and enables or disables its own `.wj` rule
- **THEN** the words use the host color when enabled and the surrounding text color when disabled, with identical text and offsets

#### Scenario: Default

- **WHEN** no host color variable or override is supplied
- **THEN** words of Jesus retain the existing red fallback
