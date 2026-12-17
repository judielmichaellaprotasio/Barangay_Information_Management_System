# Database and SQL

**Status:** Draft guidance. No production schema, connection settings, or credentials are defined here.

## Data and schema design

1. Complete [DATA-INVENTORY-TEMPLATE.md](./DATA-INVENTORY-TEMPLATE.md) with the project owner before deciding which fields to store.
2. Define keys, relationships, uniqueness, nullability, retention, and deletion rules from approved requirements.
3. Use schema migrations reviewed and applied through a controlled deployment process; do not edit production data structures ad hoc.
4. Use a dedicated MySQL account for the application with only the required database and table permissions. Do not connect as a database administrator.
5. Use TLS for database connections when supported by the deployment topology. Restrict network access to the application service.
6. Plan how backups, exports, and any sensitive fields are protected. Encryption does not replace access controls or key management.

## SQL value placeholders in PHP

Use PDO prepared statements (or the chosen library's equivalent) for every value supplied by a user or other untrusted source. These examples are illustrative only; `example_records` is not an approved BIMS table.

```php
$sql = 'SELECT id, status
        FROM example_records
        WHERE id = :record_id';

$statement = $pdo->prepare($sql);
$statement->execute([
    'record_id' => $recordId,
]);

$record = $statement->fetch(PDO::FETCH_ASSOC);
```

In this example, `:record_id` is a named value placeholder. It is bound as data; it does not become part of the SQL syntax.

```php
$sql = 'UPDATE example_records
        SET status = :new_status
        WHERE id = :record_id';

$statement = $pdo->prepare($sql);
$statement->execute([
    'new_status' => $validatedStatus,
    'record_id' => $recordId,
]);
```

Validate values on the server before using them, and perform the record-level authorization check before returning or changing a record. Prepared statements prevent values from being interpreted as SQL; they do not provide authorization or input validation.

## Placeholder rules

- Use placeholders for values such as IDs, dates, and approved status values.
- A placeholder cannot stand for a table name, column name, sort direction, or a whole SQL fragment. If one of these must vary, select it from a fixed server-side allowlist; never concatenate arbitrary request text into SQL.
- Keep placeholder names descriptive and aligned with the actual field purpose (for example, `:record_id`), not with secret values.
- Do not interpolate values into a query string, even after escaping.
- Use database constraints as a second line of defense, not as a substitute for application checks.

## Database error handling

- Show users a generic error and a correlation/reference ID when appropriate.
- Keep diagnostic details in access-controlled logs; do not log passwords, tokens, full sensitive records, or raw request bodies by default.
- Do not return SQL text, connection details, table names, or stack traces to a browser.
