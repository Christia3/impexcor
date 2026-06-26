<?php

/**
 * Minimal, dependency-free .xlsx (OOXML SpreadsheetML) writer. Pure PHP — it
 * builds the workbook ZIP by hand (stored entries) so it works even when the
 * `zip` extension is unavailable. Replaces the Node `exceljs` dependency.
 *
 * Usage:
 *   $xlsx = new ExcelExport('Sales');
 *   $xlsx->headerRow(['Order #', 'Customer', ...]);
 *   $xlsx->row(['IMPX-...', 'Jean', ..., 15300], [5 => 'number']);
 *   $bytes = $xlsx->output();
 */
class ExcelExport
{
    private string $sheetName;
    private string $rowsXml = '';
    private int $rowIndex = 0;

    public function __construct(string $sheetName = 'Sheet1')
    {
        $this->sheetName = $sheetName;
    }

    private static function esc(string $text): string
    {
        return htmlspecialchars($text, ENT_QUOTES | ENT_XML1, 'UTF-8');
    }

    private static function colRef(int $col, int $row): string
    {
        $ref = '';
        $col++;
        while ($col > 0) {
            $mod = ($col - 1) % 26;
            $ref = chr(65 + $mod) . $ref;
            $col = intdiv($col - 1, 26);
        }
        return $ref . $row;
    }

    /**
     * Append a row. $types maps a column index to 'number' (default is text).
     * $style is the cell style index (1 = bold header).
     */
    public function row(array $cells, array $types = [], int $style = 0): void
    {
        $this->rowIndex++;
        $cellsXml = '';
        $col = 0;
        foreach ($cells as $value) {
            $ref = self::colRef($col, $this->rowIndex);
            $s = $style ? " s=\"{$style}\"" : '';
            if (($types[$col] ?? 'string') === 'number' && is_numeric($value)) {
                $cellsXml .= "<c r=\"{$ref}\"{$s}><v>" . (float) $value . "</v></c>";
            } elseif ($value === null || $value === '') {
                $cellsXml .= "<c r=\"{$ref}\"{$s}/>";
            } else {
                $cellsXml .= "<c r=\"{$ref}\"{$s} t=\"inlineStr\"><is><t xml:space=\"preserve\">"
                    . self::esc((string) $value) . "</t></is></c>";
            }
            $col++;
        }
        $this->rowsXml .= "<row r=\"{$this->rowIndex}\">{$cellsXml}</row>";
    }

    public function headerRow(array $cells): void
    {
        $this->row($cells, [], 1);
    }

    private function sheetXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<sheetData>' . $this->rowsXml . '</sheetData></worksheet>';
    }

    private function workbookXml(): string
    {
        $name = self::esc($this->sheetName);
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            . 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            . "<sheets><sheet name=\"{$name}\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>";
    }

    private function stylesXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>'
            . '<font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
            . '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>'
            . '<borders count="1"><border/></borders>'
            . '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            . '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            . '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>'
            . '</styleSheet>';
    }

    public function output(): string
    {
        $files = [
            '[Content_Types].xml' =>
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                . '<Default Extension="xml" ContentType="application/xml"/>'
                . '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
                . '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
                . '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
                . '</Types>',
            '_rels/.rels' =>
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
                . '</Relationships>',
            'xl/_rels/workbook.xml.rels' =>
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
                . '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
                . '</Relationships>',
            'xl/workbook.xml' => $this->workbookXml(),
            'xl/styles.xml' => $this->stylesXml(),
            'xl/worksheets/sheet1.xml' => $this->sheetXml(),
        ];

        return self::zip($files);
    }

    /** Build a ZIP archive (stored / no compression) from name => bytes. */
    private static function zip(array $files): string
    {
        $local = '';
        $central = '';
        $offset = 0;
        foreach ($files as $name => $data) {
            $crc = crc32($data);
            $len = strlen($data);
            $nameLen = strlen($name);

            $localHeader = pack('V', 0x04034b50)
                . pack('v', 20) . pack('v', 0) . pack('v', 0)
                . pack('v', 0) . pack('v', 0)
                . pack('V', $crc) . pack('V', $len) . pack('V', $len)
                . pack('v', $nameLen) . pack('v', 0)
                . $name;
            $local .= $localHeader . $data;

            $central .= pack('V', 0x02014b50)
                . pack('v', 20) . pack('v', 20) . pack('v', 0) . pack('v', 0)
                . pack('v', 0) . pack('v', 0)
                . pack('V', $crc) . pack('V', $len) . pack('V', $len)
                . pack('v', $nameLen) . pack('v', 0) . pack('v', 0)
                . pack('v', 0) . pack('v', 0) . pack('V', 0)
                . pack('V', $offset)
                . $name;

            $offset += strlen($localHeader) + $len;
        }

        $eocd = pack('V', 0x06054b50)
            . pack('v', 0) . pack('v', 0)
            . pack('v', count($files)) . pack('v', count($files))
            . pack('V', strlen($central)) . pack('V', strlen($local))
            . pack('v', 0);

        return $local . $central . $eocd;
    }
}
