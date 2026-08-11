Every import starts as a CSV[^shape], and the importer only ever reads the
first sheet of a workbook — which is the thing people lose an afternoon to.

:::callout{type=warning}
The importer reads the **first sheet** of a workbook and ignores the rest.
Split a multi-sheet export before you upload it, or the rows you cared about
never arrive.
:::

![The importer's field-mapping step, with source columns on the left and destination fields on the right.](/placeholder-600x400.svg "Field mapping — step two of three.")

### Posting the file

```js
const form = new FormData();
form.append("file", file);
const res = await fetch("/api/import", { method: "POST", body: form });
```

```python
with open("export.csv", "rb") as handle:
    res = requests.post("https://example.com/api/import", files={"file": handle})
```

```sh
curl --fail -F file=@export.csv https://example.com/api/import
```

### The columns it recognises

<table>
  <caption>Every column the importer recognises, and what it does with one it does not</caption>
  <thead>
    <tr>
      <th scope="col">Column</th>
      <th scope="col">Type</th>
      <th scope="col">Required</th>
      <th scope="col">Default</th>
      <th scope="col">Normalised</th>
      <th scope="col">Rejected when</th>
      <th scope="col">Notes</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>email</code></td>
      <td>string</td>
      <td>yes</td>
      <td>—</td>
      <td>lowercased, trimmed</td>
      <td>no <code>@</code>, or over 254 characters</td>
      <td>The row key. A repeat updates the earlier row.</td>
    </tr>
    <tr>
      <td><code>full_name</code></td>
      <td>string</td>
      <td>no</td>
      <td>empty</td>
      <td>whitespace collapsed</td>
      <td>over 200 characters</td>
      <td>Written as given; never split into parts.</td>
    </tr>
    <tr>
      <td><code>signed_up_at</code></td>
      <td>date</td>
      <td>no</td>
      <td>import time</td>
      <td>parsed as UTC</td>
      <td>not ISO 8601</td>
      <td>A date with no time is midnight UTC.</td>
    </tr>
    <tr>
      <td><code>plan</code></td>
      <td>enum</td>
      <td>no</td>
      <td><code>free</code></td>
      <td>lowercased</td>
      <td>not one of the four plan names</td>
      <td>An unknown plan fails the row, not the file.</td>
    </tr>
    <tr>
      <td><code>locale</code></td>
      <td>string</td>
      <td>no</td>
      <td><code>en</code></td>
      <td>BCP 47, hyphenated</td>
      <td>not a language subtag</td>
      <td>Region is kept when you send one.</td>
    </tr>
  </tbody>
</table>

A row the importer rejects is written to the error report, which you can
<a href="https://example.com/docs/import-errors" target="_blank">read in the
API reference</a> before you re-upload.

[^shape]: Comma-separated, UTF-8, with a header row. Semicolon-delimited
files are rejected outright rather than guessed at, because a guess that is
wrong once is wrong for every row in the file.
