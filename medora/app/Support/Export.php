<?php
namespace App\Support;

use Illuminate\Http\Request;
use ZipArchive;

/**
 * FR-22, FR-32, FR-34: one place that turns a table (head + rows) into
 * JSON, CSV, a native .xlsx file (no external library) or a print-ready RTL HTML page
 * (the browser's "Save as PDF" gives a compact PDF with perfect Arabic shaping).
 */
class Export
{
    /** Arabic column titles used by the xlsx and printable outputs. */
    public const LABELS = [
        'item' => 'الصنف', 'name' => 'الاسم', 'barcode' => 'الباركود', 'category' => 'الفئة', 'unit' => 'الوحدة',
        'min_threshold' => 'الحد الأدنى', 'quantity' => 'الكمية', 'earliest_expiry' => 'أقرب انتهاء', 'status' => 'الحالة',
        'department' => 'القسم', 'batch' => 'الدفعة', 'expiry_date' => 'تاريخ الانتهاء', 'days_left' => 'الأيام المتبقية',
        'time' => 'الوقت', 'type' => 'النوع', 'user' => 'المستخدم', 'id' => 'الرقم', 'donor' => 'الجهة المانحة',
        'arrival_date' => 'تاريخ الوصول', 'shipments' => 'عدد الشحنات', 'action' => 'الإجراء', 'entity' => 'الكيان', 'ip' => 'عنوان IP',
        'min' => 'الحد الأدنى', 'missing' => 'النقص',
    ];

    public static function respond(Request $r, string $name, string $title, array $head, array $rows)
    {
        return match ($r->query('format')) {
            'csv' => self::csv("$name.csv", $head, $rows),
            'xlsx' => self::xlsx("$name.xlsx", $title, $head, $rows),
            'html', 'pdf' => self::html($title, $head, $rows, $r),
            default => response()->json(['columns' => $head, 'rows' => $rows]),
        };
    }

    public static function csv(string $file, array $head, array $rows)
    {
        return response()->streamDownload(function () use ($head, $rows) {
            $o = fopen('php://output', 'w'); fwrite($o, "\xEF\xBB\xBF"); fputcsv($o, $head);
            foreach ($rows as $row) fputcsv($o, $row); fclose($o);
        }, $file, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private static function clean($v): string
    {
        return htmlspecialchars(preg_replace('/[^\x{9}\x{A}\x{D}\x{20}-\x{D7FF}\x{E000}-\x{FFFD}]/u', '', (string) $v), ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }

    private static function col(int $i): string
    {
        $s = ''; for ($i++; $i > 0; $i = intdiv($i - 1, 26)) $s = chr(65 + ($i - 1) % 26) . $s; return $s;
    }

    public static function xlsx(string $file, string $title, array $head, array $rows)
    {
        $cell = function (int $c, int $r, $v, bool $bold) {
            $ref = self::col($c) . $r; $s = $bold ? ' s="1"' : '';
            if (is_int($v) || is_float($v)) return "<c r=\"$ref\"$s><v>$v</v></c>";
            return "<c r=\"$ref\"$s t=\"inlineStr\"><is><t xml:space=\"preserve\">" . self::clean($v) . '</t></is></c>';
        };
        $labels = array_map(fn ($h) => self::LABELS[$h] ?? $h, $head);
        $xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><sheetData>';
        $xml .= '<row r="1">' . implode('', array_map(fn ($h, $i) => $cell($i, 1, $h, true), $labels, array_keys($labels))) . '</row>';
        foreach (array_values($rows) as $ri => $row) {
            $xml .= '<row r="' . ($ri + 2) . '">';
            foreach (array_values($row) as $ci => $v) $xml .= $v === null ? '' : $cell($ci, $ri + 2, $v, false);
            $xml .= '</row>';
        }
        $xml .= '</sheetData></worksheet>';
        $sheet = mb_substr(preg_replace('/[\\\\\/\?\*\[\]:]/u', ' ', $title), 0, 30) ?: 'Medora';
        $tmp = tempnam(sys_get_temp_dir(), 'mx');
        $z = new ZipArchive; $z->open($tmp, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $z->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
        $z->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
        $z->addFromString('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' . self::clean($sheet) . '" sheetId="1" r:id="rId1"/></sheets></workbook>');
        $z->addFromString('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
        $z->addFromString('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
        $z->addFromString('xl/worksheets/sheet1.xml', $xml);
        $z->close();
        return response()->download($tmp, $file, ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])->deleteFileAfterSend(true);
    }

    /** Light, print-ready page. "Print / Save as PDF" in the browser produces a small PDF. */
    public static function html(string $title, array $head, array $rows, ?Request $r = null)
    {
        $e = fn ($v) => htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8');
        $hospital = $r?->user()?->hospital?->name ?? 'Medora';
        $th = implode('', array_map(fn ($h) => '<th>' . $e(self::LABELS[$h] ?? $h) . '</th>', $head));
        $tb = '';
        foreach ($rows as $row) $tb .= '<tr>' . implode('', array_map(fn ($v) => '<td>' . $e($v) . '</td>', $row)) . '</tr>';
        if ($tb === '') $tb = '<tr><td colspan="' . count($head) . '">لا توجد بيانات</td></tr>';
        $html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' . $e($title) . '</title>'
            . '<style>body{font-family:Tahoma,Arial,sans-serif;margin:24px;color:#102a33}h1{font-size:20px;margin:0}p{margin:4px 0 14px;color:#555;font-size:13px}'
            . 'table{border-collapse:collapse;width:100%}th,td{border:1px solid #9aa;padding:6px 8px;font-size:13px;text-align:right}th{background:#e3eef1}'
            . 'button{margin-bottom:12px;padding:8px 16px;font-size:14px}@media print{.no-print{display:none}body{margin:8mm}}</style></head><body>'
            . '<button class="no-print" onclick="window.print()">طباعة / حفظ PDF</button>'
            . '<h1>' . $e($title) . '</h1><p>' . $e($hospital) . ' — ' . $e(now()->format('Y-m-d H:i')) . '</p>'
            . '<table><thead><tr>' . $th . '</tr></thead><tbody>' . $tb . '</tbody></table>'
            . ($r?->boolean('print') ? '<script>window.onload=function(){window.print()}</script>' : '') . '</body></html>';
        return response($html, 200, ['Content-Type' => 'text/html; charset=UTF-8']);
    }
}
