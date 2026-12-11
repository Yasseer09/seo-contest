## Why

A queued directory search can restore stale filters after a user changes or clears them. Approval and reactivation buttons also have identical accessible names across rows, so their targets are ambiguous when navigating by button.

## What Changes

- Cancel any queued search when a role or status filter is applied or when the filters are cleared.
- Include the member's name in the accessible name of the approval and reactivation buttons.

## Capabilities

### Modified Capabilities

- `club-membership`: Keep directory URL filters consistent and identify the target of each membership action.

## Impact

The club directory client components and their regression tests change. The existing member operations, permissions and URL parameters stay the same.
