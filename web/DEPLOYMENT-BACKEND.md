# Backend ownership

Firestore rules, Firestore indexes, Storage rules and Cloud Functions for project `zeeprep01`
are owned by the **mobile repository** (`E:\1. Skillizee\Zee Prep - Mobile App`,
`CHIRAG-GOUR/ZeePrep-MobileApp`). Both apps use the same backend.

This repository deploys **hosting only** (`firebase deploy --only hosting`).

Why: both repositories used to deploy their own `firestore.rules` and a `functions/` codebase
named `default` to the same project. Whichever deployed last silently replaced the other's
rules and deleted every function missing from its source.

The old copies (`firestore.rules`, `storage.rules`, `functions/`) are kept here only for
reference and are no longer deployed. Do not edit them; change the mobile repository instead.
