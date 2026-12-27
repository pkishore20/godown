<?php

namespace App\Services\Insights;

use ZipArchive;

/** A saved report, kept as CSV text, written out in the file format the user asked for. */
class ReportFile
{
    /** format => content type */
    public const FORMATS = [
        'csv' => 'text/csv',
        'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'pdf' => 'application/pdf',
    ];

    private const PAGE = [842, 595];

    private const MARGIN = 30;

    private const ROWS_PER_PAGE = 32;

    public function render(string $csv, string $format, string $title): string
    {
        return match ($format) {
            'xlsx' => $this->xlsx($this->rows($csv)),
            'pdf' => $this->pdf($this->rows($csv), $title),
            default => $csv,
        };
    }

    /** @return list<list<string>> The header first. */
    private function rows(string $csv): array
    {
        $stream = fopen('php://memory', 'r+');
        fwrite($stream, $csv);
        rewind($stream);
        $rows = [];
        while (($line = fgetcsv($stream, escape: '')) !== false) {
            // The quote that stops a CSV cell running as a formula is not needed here: these cells are plain text.
            $rows[] = array_map(fn ($v) => (string) preg_replace('/^\'(?=[=+\-@\t\r])/', '', (string) $v), $line);
        }
        fclose($stream);

        return $rows;
    }

    /** A number as a spreadsheet would hold it: codes such as 007 stay text. */
    private function isNumber(string $value): bool
    {
        return preg_match('/^-?(0|[1-9]\d{0,14})(\.\d+)?$/', $value) === 1;
    }

    /** @param  list<list<string>>  $rows */
    private function xlsx(array $rows): string
    {
        $sheet = '';
        foreach ($rows as $n => $row) {
            $sheet .= '<row>';
            foreach ($row as $value) {
                $style = $n === 0 ? ' s="1"' : '';
                if ($n > 0 && $this->isNumber($value)) {
                    $sheet .= "<c><v>{$value}</v></c>";

                    continue;
                }
                $text = htmlspecialchars((string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $value), ENT_XML1 | ENT_QUOTES, 'UTF-8');
                $sheet .= "<c t=\"inlineStr\"{$style}><is><t xml:space=\"preserve\">{$text}</t></is></c>";
            }
            $sheet .= '</row>';
        }
        $xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
        $main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
        $rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
        $pack = 'http://schemas.openxmlformats.org/package/2006';
        $type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
        $files = [
            '[Content_Types].xml' => "<Types xmlns=\"{$pack}/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"{$type}.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"{$type}.worksheet+xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"{$type}.styles+xml\"/></Types>",
            '_rels/.rels' => "<Relationships xmlns=\"{$pack}/relationships\"><Relationship Id=\"rId1\" Type=\"{$rel}/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>",
            'xl/workbook.xml' => "<workbook xmlns=\"{$main}\" xmlns:r=\"{$rel}\"><sheets><sheet name=\"Report\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>",
            'xl/_rels/workbook.xml.rels' => "<Relationships xmlns=\"{$pack}/relationships\"><Relationship Id=\"rId1\" Type=\"{$rel}/worksheet\" Target=\"worksheets/sheet1.xml\"/><Relationship Id=\"rId2\" Type=\"{$rel}/styles\" Target=\"styles.xml\"/></Relationships>",
            'xl/styles.xml' => "<styleSheet xmlns=\"{$main}\"><fonts count=\"2\"><font/><font><b/></font></fonts><fills count=\"1\"><fill/></fills><borders count=\"1\"><border/></borders><cellStyleXfs count=\"1\"><xf/></cellStyleXfs><cellXfs count=\"2\"><xf/><xf fontId=\"1\" applyFont=\"1\"/></cellXfs></styleSheet>",
            'xl/worksheets/sheet1.xml' => "<worksheet xmlns=\"{$main}\"><sheetData>{$sheet}</sheetData></worksheet>",
        ];

        $path = tempnam(sys_get_temp_dir(), 'xlsx');
        $zip = new ZipArchive;
        $zip->open($path, ZipArchive::OVERWRITE);
        foreach ($files as $name => $body) {
            $zip->addFromString($name, $xml.$body);
        }
        $zip->close();
        $content = (string) file_get_contents($path);
        unlink($path);

        return $content;
    }

    /**
     * A plain landscape A4 table, using the fonts every PDF reader has. Those hold Latin letters only:
     * text in other scripts shows as "?", which the CSV and Excel files do not do.
     *
     * @param  list<list<string>>  $rows
     */
    private function pdf(array $rows, string $title): string
    {
        $header = array_shift($rows) ?? [];
        $width = self::PAGE[0] - 2 * self::MARGIN;
        // Columns share the page in proportion to their longest text.
        $longest = array_map('mb_strlen', $header);
        foreach ($rows as $row) {
            foreach ($row as $i => $value) {
                $longest[$i] = max($longest[$i] ?? 0, mb_strlen($value));
            }
        }
        $weights = array_map(fn ($n) => min(max($n, 6), 40), $longest);
        $widths = array_map(fn ($w) => $width * $w / max(array_sum($weights), 1), $weights);
        // A column of figures has its heading on the right too.
        $figures = array_map(fn ($i) => $rows !== [] && $this->isNumber($rows[0][$i] ?? ''), array_keys($header));
        $header = array_map(fn ($h) => ucfirst(str_replace('_', ' ', $h)), $header);

        $pages = array_chunk($rows, self::ROWS_PER_PAGE) ?: [[]];
        $streams = [];
        foreach ($pages as $n => $page) {
            $y = self::PAGE[1] - self::MARGIN - 12;
            $out = $this->text(self::MARGIN, $y, 'F2', 13, $title);
            $out .= $this->text(self::PAGE[0] - self::MARGIN - 60, $y, 'F1', 8, 'Page '.($n + 1).' of '.count($pages));
            $y -= 28;
            foreach ([$header, ...$page] as $line => $row) {
                $x = self::MARGIN;
                foreach ($widths as $i => $w) {
                    $value = $row[$i] ?? '';
                    $fits = max((int) floor(($w - 6) / 4.6), 1);
                    if (mb_strlen($value) > $fits) {
                        $value = mb_substr($value, 0, max($fits - 2, 1)).'..';
                    }
                    // Figures line up on the right. Helvetica digits are all the same width.
                    $at = match (true) {
                        $line > 0 && $this->isNumber($value) => $x + $w - 6 - 8 * (strlen($value) * 0.556 - substr_count($value, '.') * 0.278 - substr_count($value, '-') * 0.223),
                        // Bold letters are a little wider than digits; this is near enough for a heading.
                        $line === 0 && ($figures[$i] ?? false) => $x + $w - 6 - 8 * 0.57 * mb_strlen($value),
                        default => $x,
                    };
                    $out .= $this->text($at, $y, $line === 0 ? 'F2' : 'F1', 8, $value);
                    $x += $w;
                }
                $out .= sprintf("0.85 G %d %.2F m %d %.2F l S\n", self::MARGIN, $y - 4, self::PAGE[0] - self::MARGIN, $y - 4);
                $y -= 15;
            }
            $streams[] = $out;
        }

        return $this->assemble($streams);
    }

    private function text(float $x, float $y, string $font, int $size, string $value): string
    {
        $before = mb_substitute_character();
        mb_substitute_character(0x3F);
        $value = (string) mb_convert_encoding(str_replace(["\r", "\n", "\t"], ' ', $value), 'Windows-1252', 'UTF-8');
        mb_substitute_character($before);
        $value = str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $value);

        return sprintf("BT /%s %d Tf %.2F %.2F Td (%s) Tj ET\n", $font, $size, $x, $y, $value);
    }

    /** @param  list<string>  $streams  one per page */
    private function assemble(array $streams): string
    {
        $objects = [1 => '<< /Type /Catalog /Pages 2 0 R >>'];
        $kids = [];
        foreach (['Helvetica', 'Helvetica-Bold'] as $i => $font) {
            $objects[3 + $i] = "<< /Type /Font /Subtype /Type1 /BaseFont /{$font} /Encoding /WinAnsiEncoding >>";
        }
        foreach ($streams as $i => $stream) {
            $page = 5 + 2 * $i;
            $kids[] = "{$page} 0 R";
            $objects[$page] = sprintf('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %d %d] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents %d 0 R >>', self::PAGE[0], self::PAGE[1], $page + 1);
            $objects[$page + 1] = '<< /Length '.strlen($stream)." >>\nstream\n{$stream}endstream";
        }
        $objects[2] = '<< /Type /Pages /Kids ['.implode(' ', $kids).'] /Count '.count($kids).' >>';
        ksort($objects);

        $pdf = "%PDF-1.4\n";
        $offsets = [];
        foreach ($objects as $n => $body) {
            $offsets[] = strlen($pdf);
            $pdf .= "{$n} 0 obj\n{$body}\nendobj\n";
        }
        $start = strlen($pdf);
        $pdf .= 'xref'."\n".'0 '.(count($objects) + 1)."\n0000000000 65535 f \n";
        foreach ($offsets as $offset) {
            $pdf .= sprintf("%010d 00000 n \n", $offset);
        }

        return $pdf.'trailer'."\n<< /Size ".(count($objects) + 1)." /Root 1 0 R >>\nstartxref\n{$start}\n%%EOF\n";
    }
}
