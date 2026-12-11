## ADDED Requirements

### Requirement: Latest directory filter intent wins

The member directory SHALL cancel a pending search when applying a role or status filter or clearing the filters.

#### Scenario: Applying a role or status cancels the queued search

- **GIVEN** a member directory with a typed search waiting to be applied
- **WHEN** the viewer selects a role or status before the search runs
- **THEN** the directory applies the selected filter with the latest search text
- **AND** the queued search does not replace that navigation

#### Scenario: Clearing filters cancels the queued search

- **GIVEN** a filtered directory with a newer search waiting to be applied
- **WHEN** the viewer clears the filters
- **THEN** the directory navigates to the unfiltered club URL
- **AND** the queued search does not restore any filter

### Requirement: Membership action names identify the person

When shown, the member directory SHALL include the target person's name in the accessible name of approval and reactivation buttons.

#### Scenario: Approve or reactivate buttons identify their targets

- **WHEN** the viewer inspects the approval or reactivation buttons for multiple members
- **THEN** each button can be distinguished by its action and the target person's name
