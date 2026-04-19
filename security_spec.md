# Security Specification - Insight Engine

## Data Invariants
1.  **Identity Lockdown**: Every document (Notes, Topics, Flashcards, Activity) MUST belong to a specific `userId`. This `userId` must strictly match the `request.auth.uid` of the creator.
2.  **Relational Integrity**:
    *   Notes can optionally reference a `topicId`.
    *   Flashcards MUST reference a valid `noteId`.
3.  **Type Safety**:
    *   Notes have a strict `type` enum: `['text', 'image', 'pdf', 'audio', 'link', 'video']`.
    *   Activity logs have a strict `type` enum or naming convention: `['add_note', 'review_card', 'take_quiz', 'login', 'add_text', 'add_image', 'add_pdf', 'add_video', 'add_link']`.
4.  **Temporal Integrity**: `createdAt` and `updatedAt` field must use `serverTimestamp()`.

## The "Dirty Dozen" (Attack Payloads)
1.  **Identity Spoofing**: Attempt to create a note with `userId: "NOT_ME"`.
2.  **State Poisoning**: Attempt to update a note's `userId` to take ownership of someone else's note.
3.  **Shadow Keys**: Attempt to create a document with extra hidden fields (e.g., `role: "admin"`).
4.  **ID Injection**: Attempt to create a document with a 1.5KB string as an ID to exhaust resources.
5.  **Type Bypass**: Attempt to set note `type` to `"malicious_script"`.
6.  **Size Attack**: Attempt to save a 5MB text block in the `title` field.
7.  **Unverified Update**: Attempt to update a note without being the owner.
8.  **Orphaned Flashcard**: Attempting to create a flashcard for a note that doesn't exist.
9.  **PII Leak**: Attempt to read another user's profile document.
10. **Global Search Attack**: Attempt to query all notes across the entire DB without a `userId` filter.
11. **Time Travel**: Attempt to set a manual `createdAt` date in the past.
12. **Immutable Swap**: Attempt to change the `createdAt` timestamp of an existing note during an update.

## Test Runner Logic
The `firestore.rules` will be verified against these invariant protections.
