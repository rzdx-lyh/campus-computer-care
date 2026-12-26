from __future__ import annotations

from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
DOCX_PATH = ROOT / "docs" / "作品介绍文档.docx"
PDF_PATH = ROOT / "docs" / "作品介绍文档.pdf"

NAVY = "17365D"
BLUE = "365F91"
ACCENT = "5B68D9"
LIGHT_BLUE = "EEF3FA"
LIGHT_GRAY = "F5F7FA"
MID_GRAY = "D9E2F3"
DARK = "263445"
MUTED = "5B6573"


def set_run_font(
    run,
    name: str = "Microsoft YaHei",
    size: float | None = None,
    bold: bool | None = None,
    color: str | None = None,
) -> None:
    run.font.name = name
    run._element.rPr.rFonts.set(qn("w:eastAsia"), name)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if color:
        run.font.color.rgb = RGBColor.from_string(color)


def set_style_font(
    style,
    name: str,
    size: float,
    bold: bool = False,
    color: str = DARK,
) -> None:
    style.font.name = name
    style._element.rPr.rFonts.set(qn("w:eastAsia"), name)
    style.font.size = Pt(size)
    style.font.bold = bold
    style.font.color.rgb = RGBColor.from_string(color)


def shade_cell(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=100, bottom=100, left=120, right=120) -> None:
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin, value in [
        ("top", top),
        ("bottom", bottom),
        ("left", left),
        ("right", right),
    ]:
        node = tc_mar.find(qn(f"w:{margin}"))
        if node is None:
            node = OxmlElement(f"w:{margin}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table, color: str = "C9D2E3", size: int = 4) -> None:
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        element = borders.find(qn(f"w:{edge}"))
        if element is None:
            element = OxmlElement(f"w:{edge}")
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), str(size))
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)


def set_repeat_table_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def add_page_field(paragraph) -> None:
    run = paragraph.add_run()
    fld_char1 = OxmlElement("w:fldChar")
    fld_char1.set(qn("w:fldCharType"), "begin")
    instr_text = OxmlElement("w:instrText")
    instr_text.set(qn("xml:space"), "preserve")
    instr_text.text = "PAGE"
    fld_char2 = OxmlElement("w:fldChar")
    fld_char2.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char1)
    run._r.append(instr_text)
    run._r.append(fld_char2)
    set_run_font(run, size=9, color=MUTED)


def add_total_pages_field(paragraph) -> None:
    run = paragraph.add_run()
    fld_char1 = OxmlElement("w:fldChar")
    fld_char1.set(qn("w:fldCharType"), "begin")
    instr_text = OxmlElement("w:instrText")
    instr_text.set(qn("xml:space"), "preserve")
    instr_text.text = "NUMPAGES"
    fld_char2 = OxmlElement("w:fldChar")
    fld_char2.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char1)
    run._r.append(instr_text)
    run._r.append(fld_char2)
    set_run_font(run, size=9, color=MUTED)


def add_field(paragraph, instruction: str, placeholder: str = "") -> None:
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    begin.set(qn("w:dirty"), "true")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = instruction
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = placeholder
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.extend([begin, instr, separate, text, end])


class IntroDocument:
    def __init__(self) -> None:
        self.doc = Document()
        self._configure_document()
        self._configure_styles()

    def _configure_document(self) -> None:
        section = self.doc.sections[0]
        section.page_width = Cm(21)
        section.page_height = Cm(29.7)
        section.top_margin = Cm(2.15)
        section.bottom_margin = Cm(1.9)
        section.left_margin = Cm(2.15)
        section.right_margin = Cm(2.0)
        section.header_distance = Cm(0.9)
        section.footer_distance = Cm(0.9)
        section.different_first_page_header_footer = True

        header = section.header.paragraphs[0]
        header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        run = header.add_run("校园电脑管家 · 作品介绍文档")
        set_run_font(run, size=8.5, color="7B8794")

        footer = section.footer.paragraphs[0]
        footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = footer.add_run("第 ")
        set_run_font(run, size=9, color=MUTED)
        add_page_field(footer)
        run = footer.add_run(" 页 / 共 ")
        set_run_font(run, size=9, color=MUTED)
        add_total_pages_field(footer)
        run = footer.add_run(" 页")
        set_run_font(run, size=9, color=MUTED)

        self.doc.core_properties.title = "校园电脑管家作品介绍文档"
        self.doc.core_properties.subject = (
            "第九届传智杯全国大学生数智创新与 AI 应用大赛"
        )
        self.doc.core_properties.author = "WAB（Web Aid Buddy）"
        self.doc.core_properties.keywords = (
            "校园电脑管家,AI诊断,维修协同,CloudBase,DeepSeek"
        )
        self.doc.core_properties.comments = "最终提交版 v1.0"

    def _configure_styles(self) -> None:
        styles = self.doc.styles
        normal = styles["Normal"]
        set_style_font(normal, "Microsoft YaHei", 10.3, color=DARK)
        normal.paragraph_format.line_spacing = 1.55
        normal.paragraph_format.space_after = Pt(4)

        for name, size, color, before, after in [
            ("Heading 1", 18, NAVY, 18, 9),
            ("Heading 2", 13.5, BLUE, 13, 6),
            ("Heading 3", 11.2, DARK, 9, 4),
        ]:
            style = styles[name]
            set_style_font(style, "Microsoft YaHei", size, bold=True, color=color)
            style.paragraph_format.space_before = Pt(before)
            style.paragraph_format.space_after = Pt(after)
            style.paragraph_format.keep_with_next = True
            style.paragraph_format.line_spacing = 1.25

        for name in ["List Bullet", "List Bullet 2"]:
            style = styles[name]
            set_style_font(style, "Microsoft YaHei", 10, color=DARK)
            style.paragraph_format.space_after = Pt(2)
            style.paragraph_format.line_spacing = 1.45

        if "TOC Title" not in styles:
            toc_style = styles.add_style("TOC Title", 1)
            set_style_font(toc_style, "Microsoft YaHei", 20, True, NAVY)
            toc_style.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
            toc_style.paragraph_format.space_after = Pt(14)

        if "Code Block" not in styles:
            code_style = styles.add_style("Code Block", 1)
            set_style_font(code_style, "Consolas", 8.7, color="263238")
            code_style.paragraph_format.left_indent = Cm(0.35)
            code_style.paragraph_format.right_indent = Cm(0.25)
            code_style.paragraph_format.space_before = Pt(4)
            code_style.paragraph_format.space_after = Pt(6)
            code_style.paragraph_format.line_spacing = 1.25

    def heading(self, text: str, level: int = 1) -> None:
        paragraph = self.doc.add_heading(text, level=level)
        if level == 1:
            paragraph.paragraph_format.space_before = Pt(18)

    def body(self, text: str, *, bold_lead: str | None = None) -> None:
        paragraph = self.doc.add_paragraph()
        paragraph.paragraph_format.first_line_indent = Pt(20)
        paragraph.paragraph_format.line_spacing = 1.55
        if bold_lead and text.startswith(bold_lead):
            r1 = paragraph.add_run(bold_lead)
            set_run_font(r1, bold=True, color=NAVY)
            r2 = paragraph.add_run(text[len(bold_lead) :])
            set_run_font(r2)
        else:
            run = paragraph.add_run(text)
            set_run_font(run)

    def bullets(self, items: list[str]) -> None:
        for item in items:
            paragraph = self.doc.add_paragraph(style="List Bullet")
            run = paragraph.add_run(item)
            set_run_font(run, size=10)

    def steps(self, items: list[str]) -> None:
        for index, item in enumerate(items, start=1):
            paragraph = self.doc.add_paragraph()
            paragraph.paragraph_format.left_indent = Cm(0.55)
            paragraph.paragraph_format.first_line_indent = Cm(-0.55)
            paragraph.paragraph_format.space_after = Pt(3)
            paragraph.paragraph_format.line_spacing = 1.45
            r1 = paragraph.add_run(f"{index}. ")
            set_run_font(r1, bold=True, color=ACCENT)
            r2 = paragraph.add_run(item)
            set_run_font(r2, size=10)

    def callout(self, text: str, fill: str = LIGHT_BLUE) -> None:
        table = self.doc.add_table(rows=1, cols=1)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        set_table_borders(table, color="B8C5DF", size=4)
        cell = table.cell(0, 0)
        shade_cell(cell, fill)
        set_cell_margins(cell, top=120, bottom=120, left=180, right=180)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.35
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run(text)
        set_run_font(run, size=10.2, bold=True, color=NAVY)
        self.doc.add_paragraph().paragraph_format.space_after = Pt(1)

    def code(self, text: str) -> None:
        table = self.doc.add_table(rows=1, cols=1)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        set_table_borders(table, color="CFD8E3", size=4)
        cell = table.cell(0, 0)
        shade_cell(cell, "F6F8FA")
        set_cell_margins(cell, top=100, bottom=100, left=150, right=150)
        p = cell.paragraphs[0]
        p.style = self.doc.styles["Code Block"]
        lines = text.strip("\n").splitlines()
        for index, line in enumerate(lines):
            if index:
                p.add_run().add_break()
            run = p.add_run(line)
            set_run_font(run, name="Consolas", size=8.7, color="263238")
        self.doc.add_paragraph().paragraph_format.space_after = Pt(1)

    def table(
        self,
        headers: list[str],
        rows: list[list[str]],
        widths: list[float] | None = None,
        font_size: float = 9.0,
    ) -> None:
        table = self.doc.add_table(rows=1, cols=len(headers))
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        set_table_borders(table)
        header_row = table.rows[0]
        set_repeat_table_header(header_row)
        for idx, header_text in enumerate(headers):
            cell = header_row.cells[idx]
            if widths:
                cell.width = Cm(widths[idx])
            shade_cell(cell, NAVY)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_margins(cell)
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_after = Pt(0)
            run = p.add_run(header_text)
            set_run_font(run, size=font_size, bold=True, color="FFFFFF")

        for row_idx, row_data in enumerate(rows):
            cells = table.add_row().cells
            for col_idx, value in enumerate(row_data):
                cell = cells[col_idx]
                if widths:
                    cell.width = Cm(widths[col_idx])
                if row_idx % 2 == 1:
                    shade_cell(cell, LIGHT_GRAY)
                cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
                set_cell_margins(cell)
                p = cell.paragraphs[0]
                p.paragraph_format.space_after = Pt(0)
                p.paragraph_format.line_spacing = 1.28
                run = p.add_run(str(value))
                set_run_font(run, size=font_size, color=DARK)
        self.doc.add_paragraph().paragraph_format.space_after = Pt(1)

    def page_break(self) -> None:
        self.doc.add_page_break()


def build_cover(doc: IntroDocument) -> None:
    for _ in range(3):
        doc.doc.add_paragraph()

    p = doc.doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("第九届传智杯全国大学生数智创新与 AI 应用大赛")
    set_run_font(run, size=10.5, bold=True, color=ACCENT)

    p = doc.doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(18)
    run = p.add_run("校园电脑管家")
    set_run_font(run, size=30, bold=True, color=NAVY)

    p = doc.doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    run = p.add_run("作品介绍文档")
    set_run_font(run, size=19, bold=True, color=BLUE)

    p = doc.doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(12)
    run = p.add_run("AI 驱动的校园电脑故障问诊与维修协同平台")
    set_run_font(run, size=13, color=MUTED)

    p = doc.doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(34)
    p.paragraph_format.space_after = Pt(26)
    run = p.add_run("先问清楚，再决定要不要修")
    set_run_font(run, size=15, bold=True, color="485B9E")

    info = doc.doc.add_table(rows=5, cols=2)
    info.alignment = WD_TABLE_ALIGNMENT.CENTER
    info.autofit = False
    set_table_borders(info, color="D9E2F3", size=4)
    rows = [
        ("参赛赛项", "AI WEB 网页开发挑战赛（团队赛）"),
        ("团队名称", "WAB（Web Aid Buddy）"),
        ("团队成员", "李永浩、许智宽、刘育贤"),
        ("项目仓库", "github.com/rzdx-lyh/campus-computer-care"),
        ("文档版本", "v1.0 最终提交版 · 2026-12-27"),
    ]
    for idx, (label, value) in enumerate(rows):
        c0, c1 = info.rows[idx].cells
        c0.width = Cm(3.4)
        c1.width = Cm(10.7)
        shade_cell(c0, LIGHT_BLUE)
        shade_cell(c1, "FBFCFE")
        set_cell_margins(c0, top=120, bottom=120)
        set_cell_margins(c1, top=120, bottom=120)
        p0 = c0.paragraphs[0]
        p0.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p0.paragraph_format.space_after = Pt(0)
        r0 = p0.add_run(label)
        set_run_font(r0, size=9.5, bold=True, color=NAVY)
        p1 = c1.paragraphs[0]
        p1.paragraph_format.space_after = Pt(0)
        r1 = p1.add_run(value)
        set_run_font(r1, size=9.5, color=DARK)


def add_toc(doc: IntroDocument) -> None:
    doc.page_break()
    p = doc.doc.add_paragraph(style="TOC Title")
    run = p.add_run("目  录")
    set_run_font(run, name="Microsoft YaHei", size=20, bold=True, color=NAVY)
    toc_p = doc.doc.add_paragraph()
    toc_p.paragraph_format.space_after = Pt(8)
    add_field(
        toc_p,
        ' TOC \\o "1-3" \\h \\z \\u ',
        "目录将在 Microsoft Word 中自动生成；右键此处可更新域。",
    )
    doc.page_break()


def build_content(doc: IntroDocument) -> None:
    doc.heading("1. 作品概览", 1)
    doc.heading("1.1 项目背景", 2)
    doc.body(
        "高校宿舍中的电脑故障具有高频、分散、表达不专业和处理时间紧的特点。"
        "学生通常只能用“黑屏”“蓝屏”“很卡”“连不上网”等现象描述问题，"
        "难以主动提供电源状态、错误码、外接屏结果等关键条件。"
    )
    doc.body(
        "传统群聊、搜索引擎和短视频能够提供零散答案，但信息版本不一致、"
        "广告干扰多，学生也难以判断哪些操作存在数据或硬件风险。"
        "学校维修渠道又常常需要学生重复描述，维修员到场后还需再次确认背景，"
        "造成沟通成本高、处理过程不可追踪、管理数据滞后。"
    )
    doc.body(
        "“校园电脑管家”围绕高校宿舍真实报修场景设计，"
        "把学生的一句口语描述转化为可核验、可执行、可流转的标准维修工单，"
        "形成“AI 问诊 → 一键工单 → 维修员处理 → 学生确认 → 评价 → 管理员看板”的闭环。"
    )

    doc.heading("1.2 一句话定位", 2)
    doc.callout(
        "面向高校宿舍的电脑 AI 诊断与维修协同平台：\n"
        "让学生少说一遍，让维修员少问一遍，让管理员看到真实过程。"
    )

    doc.heading("1.3 目标用户与核心价值", 2)
    doc.table(
        ["用户", "典型痛点", "系统提供的价值"],
        [
            ["学生", "不会描述、不知道能否自行处理、报修重复填写", "自然语言问诊、知识依据、一键转工单、确认与评价"],
            ["维修员", "出发前信息不足、现场重复询问、额外上传统计", "共享队列、完整问诊快照、维修建议、记录与确认流转"],
            ["管理员", "真实进度看不到、统计依赖二次上传", "同一份服务端工单、积压/超时提醒、完成率与 CSV 导出"],
        ],
        widths=[2.2, 6.1, 8.3],
    )

    doc.heading("1.4 作品范围与边界", 2)
    doc.bullets(
        [
            "主流程聚焦故障问诊、工单流转、学生确认和管理看板，避免功能堆叠。",
            "AI 结论只作辅助，涉及拆机、进液、冒烟或数据风险时提示寻求专业维修。",
            "设备信息只作为浏览器能读取的可选补充，不伪装成硬件体检或健康分。",
            "当前演示数据保存在服务端 JSON 文件，生产环境应替换为数据库。",
        ]
    )

    doc.heading("2. 需求分析与业务流程", 1)
    doc.heading("2.1 真实痛点拆解", 2)
    doc.bullets(
        [
            "信息不完整：学生难以准确描述错误码、触发条件和已尝试步骤。",
            "判断门槛高：学生不知道问题属于软件、网络还是硬件，容易误操作。",
            "协作断裂：学生、维修员、管理员各自持有不同版本的记录。",
            "关单口径不一致：工作人员认为已修好，但学生问题仍可能存在。",
            "管理数据失真：统计依赖维修员手工上传，既增加负担又难以实时更新。",
        ]
    )

    doc.heading("2.2 唯一主流程", 2)
    doc.callout(
        "描述问题 → AI 问诊 → 标准工单 → 维修员处理 → 学生确认 → 评价 → 管理看板"
    )
    doc.steps(
        [
            "学生用自然语言说明故障，AI 结合本地知识追问并给出安全排查建议。",
            "需要维修时，一键把故障现象、设备、优先级和完整问诊记录带入工单。",
            "维修员从服务端共享队列接单，填写维修过程并提交学生确认。",
            "学生在“我的工单”确认解决或退回重开；确认解决后才正式完成并评价。",
            "管理员直接读取同一份工单，实时查看积压、超时、完成率和高频问题。",
        ]
    )

    doc.heading("2.3 需求拆解", 2)
    doc.table(
        ["角色", "核心需求", "对应功能"],
        [
            ["学生", "快速获得可信建议，减少重复描述", "多轮问诊、证据来源、工单自动带入、进度与确认"],
            ["维修员", "获取完整背景，规范记录与交还确认", "共享工作台、接单、AI 维修建议、提交学生确认"],
            ["管理员", "看到真实服务过程并及时发现积压", "实时看板、超时提醒、高频故障、评价与 CSV"],
        ],
        widths=[2.2, 6.0, 8.4],
    )

    doc.heading("2.4 产品设计原则", 2)
    doc.bullets(
        [
            "一条主流程优先：所有核心页面服务于同一个真实行业务闭环。",
            "证据优先：展示知识来源、匹配关键词与风险等级，不制造“黑盒答案”。",
            "服务端可信：身份、角色和工单状态由服务端校验与维护。",
            "确认闭环：维修员不能单方面结束工单，学生拥有最终确认权。",
            "可降级运行：无模型密钥或网络异常时，仍保留安全可用的本地知识结果。",
        ]
    )

    doc.heading("3. 系统方案与技术架构", 1)
    doc.heading("3.1 总体架构", 2)
    doc.body(
        "系统采用 Next.js App Router 前后端一体化架构。浏览器负责页面交互与状态展示，"
        "Route Handler 负责 CloudBase 令牌校验、AI 编排、共享工单和知识检索，"
        "所有服务端密钥均不进入前端打包产物。"
    )
    doc.table(
        ["层次", "主要技术", "职责"],
        [
            ["表现层", "Next.js 15、React 19、TypeScript、Tailwind CSS", "学生、维修员、管理员页面及响应式交互"],
            ["接口层", "Next.js Route Handlers", "鉴权、诊断、维修建议、工单与知识检索 API"],
            ["AI 编排层", "OpenAI SDK、DeepSeek、本地知识库、轻量向量 RAG", "追问、召回、结构化诊断、降级兜底"],
            ["数据层", "服务端 JSON 工单、CloudBase UID、本地向量库", "共享工单、事件时间线、身份与维修资料"],
            ["质量与离线", "Node Test Runner、GitHub Actions、PWA", "类型检查、测试、构建与弱网访问"],
        ],
        widths=[2.5, 6.0, 8.1],
    )

    doc.heading("3.2 技术选型", 2)
    doc.table(
        ["技术", "选型理由"],
        [
            ["Next.js 15 + React 19", "页面与 API 同仓维护，适合赛事快速迭代和服务端密钥隔离"],
            ["TypeScript 严格模式", "统一领域模型和接口契约，在构建前发现类型错误"],
            ["CloudBase Web SDK", "支持邮箱密码/验证码登录、注册、找回密码与统一身份"],
            ["DeepSeek（OpenAI 兼容）", "中文故障理解较好、支持流式输出，便于接入 RAG 与结构化 JSON"],
            ["轻量向量检索", "无需额外向量数据库即可实现确定、可解释的本地检索"],
            ["Node Test Runner + Actions", "标准依赖主、自动化回归，持续保证提交质量"],
        ],
        widths=[4.3, 12.3],
    )

    doc.heading("3.3 数据与状态流转", 2)
    doc.table(
        ["状态", "含义", "允许的后续动作"],
        [
            ["pending", "待接单", "维修员接单，进入维修中"],
            ["repairing", "维修中", "保存维修记录，提交学生确认"],
            ["pending_confirmation", "待学生确认", "学生确认解决或退回重新维修"],
            ["completed", "已完成", "学生提交 1—5 星评价和文字反馈"],
        ],
        widths=[4.0, 4.2, 8.4],
    )
    doc.body(
        "所有状态变化都会记录操作者、时间与必要备注。学生工单绑定 CloudBase UID，"
        "换设备重新登录后仍可找回；API 只接受服务端校验过的身份，不信任客户端提交的角色字段。"
    )

    doc.heading("3.4 权限与安全设计", 2)
    doc.bullets(
        [
            "浏览器只提交 CloudBase access token，服务端调用 introspection 与 user.me 双重确认。",
            "维修员与管理员角色由服务端邮箱/用户名白名单映射，前端无法自行提权。",
            "学生只能读取和确认自己的工单；管理员不能越权代替维修员接单。",
            "DeepSeek Key 与 CloudBase 配置只写入服务端环境变量，`.env.local` 不进入 Git。",
            "高风险硬件操作必须提示断电和安全边界，AI 结果仅作辅助。",
        ]
    )

    doc.heading("4. 核心功能与使用流程", 1)
    doc.heading("4.1 学生端", 2)
    doc.bullets(
        [
            "首页明确“先问清楚，再决定要不要修”，提供问诊、图谱、工单与个人记录入口。",
            "AI 诊断支持自然语言与语音输入，展示风险等级、可能原因、排查步骤和知识来源。",
            "设备信息页只读取浏览器允许的 CPU、内存、网络、电量信息，作为可选上下文。",
            "一键转工单自动带入标题、设备类型、原始描述、优先级和完整问诊快照。",
            "“我的工单”展示负责人、维修记录与进度，支持确认解决、退回重开和评价。",
        ]
    )

    doc.heading("4.2 维修员端", 2)
    doc.bullets(
        [
            "从服务端共享队列查看待接单工单，接单后获取学生联系方式、宿舍和预约时间。",
            "原始描述与 AI 问诊快照并排呈现，减少现场重复询问。",
            "按需生成 AI 维修摘要，包含可能原因、工具备件、预计工时和验收步骤。",
            "填写有效维修记录后提交学生确认；不能绕过学生单方面关闭工单。",
            "特供资料库支持本地向量检索与图文/视频课件浏览。",
        ]
    )

    doc.heading("4.3 管理员端", 2)
    doc.bullets(
        [
            "直接读取同一份服务端工单，不依赖维修员手工上传统计快照。",
            "展示待接单、维修中、待确认、超时、完成率、高频故障与学生评价。",
            "自动提醒待接单积压和即将或已经超时的工单，方便安排维修资源。",
            "按 30 秒周期刷新，排除演示工单，并可导出当前真实工单 CSV。",
        ]
    )

    doc.heading("4.4 知识图谱与离线能力", 2)
    doc.body(
        "故障知识图谱以 10 类故障、25 条本地知识为基础，支持分类展开、"
        "线索定位和携带问题直接进入 AI 问诊。PWA 与 Service Worker 在弱网或离线时"
        "保留基础页面与本地知识入口，API 数据不进入静态缓存。"
    )

    doc.heading("5. AI 技术方案与创新点", 1)
    doc.heading("5.1 模型选型理由", 2)
    doc.body(
        "项目选择兼容 OpenAI SDK 的 DeepSeek 接口作为在线诊断模型，主要考虑中文理解、"
        "流式响应、结构化输出与调用成本的平衡。相比微调本地模型，RAG 将模型能力与"
        "校园知识解耦：知识库更新后无需重新训练即可生效，并能展示来源与置信度；"
        "未配置密钥时自动切换到可解释的本地知识降级通道。"
    )

    doc.heading("5.2 集成方式", 2)
    doc.steps(
        [
            "前端提交故障描述、最近对话历史与角色信息。",
            "服务端并行准备关键词命中、轻量向量召回与可选联网证据。",
            "系统 Prompt 组合角色、证据和安全边界，要求模型输出结构化 JSON。",
            "响应通过流式事件返回，前端逐段渲染并在结束时展示完整结果。",
            "后端清洗 Markdown 围栏、校验字段并规范化；异常时返回降级结果。",
        ]
    )

    doc.heading("5.3 优化策略", 2)
    doc.table(
        ["优化维度", "策略", "效果"],
        [
            ["上下文成本", "最近 8 条历史、单条 2000 字、当前描述 500 字", "控制 Token 与无关上下文"],
            ["检索准确", "关键词阈值、字符 n-gram 向量、Top-5 与相似度过滤", "减少误命中与噪声证据"],
            ["响应速度", "流式输出、增量渲染", "降低等待感，长回答更早可见"],
            ["稳定性", "JSON 清洗、字段规范化、流中断保留已输出内容", "格式异常时不崩溃"],
            ["可用性", "无 Key / 模型失败 / 联网失败均可降级", "保证主流程持续可用"],
        ],
        widths=[3.1, 8.1, 5.4],
    )

    doc.heading("5.4 技术创新点", 2)
    doc.steps(
        [
            "关键词精确召回与轻量字符 n-gram 向量检索并行，兼顾短文本精确命中与长尾表达。",
            "证据驱动的结构化诊断：来源、匹配关键词、置信度与风险等级同时呈现。",
            "受控多轮问诊：信息充分度判断、追问问题与上下文长度限制形成可控状态机。",
            "错误码上下文注入，将常见蓝屏代码与知识库映射后送入 Prompt。",
            "可降级 AI 工程链路：无密钥、非标准 JSON、流中断和网络异常均保留可用结果。",
            "CloudBase access token 服务端双重验证与白名单角色映射，权限逻辑不进入前端。",
        ]
    )

    doc.heading("5.5 应用创新点", 2)
    doc.steps(
        [
            "诊断即工单：口语描述、问诊依据与安全建议自动转为维修员可理解的结构化记录。",
            "一次采集、三方复用：学生只提交一次，维修员直接处理，管理员读取同一份服务端状态。",
            "学生确认制闭环：维修员提交完成不等于关单，学生确认解决才结束，未解决可退回重开。",
            "管理端实时看板：自动聚合积压、超时、完成率、高频故障与评价，支持 CSV 导出。",
            "维修员知识资产：特供资料库将图文与视频课件纳入本地向量检索，形成可复用经验。",
            "弱网与离线入口：PWA 保留知识图谱和本地故障知识，降低网络条件对服务的影响。",
        ]
    )

    doc.page_break()
    doc.heading("6. API 配置与导入操作步骤", 1)
    doc.body(
        "本章给出从零导入 DeepSeek API 与 CloudBase 配置的完整操作。"
        "所有密钥只写入本机 `.env.local` 或部署平台环境变量，禁止写进源代码、文档、截图或 Git 提交。"
    )

    doc.heading("6.1 准备工作", 2)
    doc.bullets(
        [
            "Node.js 20 或更新版本（CI 使用 Node.js 22），以及 npm。",
            "DeepSeek API Key；未配置时系统仍可使用本地知识降级通道。",
            "CloudBase 环境 ID、区域与 publishable key。",
            "至少一个学生账号；维修员/管理员账号注册后，将其邮箱或用户名写入白名单。",
        ]
    )

    doc.heading("6.2 导入 DeepSeek API", 2)
    doc.heading("步骤 1：复制环境变量模板", 3)
    doc.body(
        "在项目根目录打开 PowerShell，将 `.env.example` 复制为 `.env.local`："
    )
    doc.code('Copy-Item .env.example .env.local')

    doc.heading("步骤 2：填写 API 配置", 3)
    doc.body(
        "使用记事本或 VS Code 打开 `.env.local`，按下面格式填写。"
        "将 `sk-xxxx` 替换为你自己的 DeepSeek API Key，不要把 Key 发给前端或提交到仓库："
    )
    doc.code(
        """DEEPSEEK_API_KEY=sk-xxxx
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
DEEPSEEK_WEB_SEARCH=false"""
    )

    doc.heading("步骤 3：保存并重启服务", 3)
    doc.body("环境变量在进程启动时读取，修改后需要重启开发或生产服务：")
    doc.code(
        """npm run typecheck
npm test
npm run build
npm start -- -p 3000"""
    )

    doc.heading("步骤 4：页面与接口验证", 3)
    doc.body(
        "打开 `http://localhost:3000/diagnosis`，输入“笔记本开机十分钟后风扇声音很大，机身很烫”，"
        "确认页面返回风险等级、原因、步骤和来源。也可在 PowerShell 中直接验证诊断 API："
    )
    doc.code(
        """Invoke-RestMethod -Method Post `
  -Uri http://localhost:3000/api/diagnose `
  -ContentType "application/json" `
  -Body '{"description":"笔记本开机十分钟后风扇声音很大","history":[],"role":"student"}'"""
    )

    doc.heading("步骤 5：确认成功与降级状态", 3)
    doc.bullets(
        [
            "成功：页面出现结构化诊断和知识依据；配置联网搜索后可展示网页来源。",
            "未配置 Key：页面明确显示本地知识检索/降级结果，不伪装成在线模型输出。",
            "Key 无效：查看服务端日志确认 401/权限错误，修正 Key 后重启服务。",
        ]
    )

    doc.heading("6.3 导入 CloudBase 身份配置", 2)
    doc.heading("步骤 1：填写环境与 publishable key", 3)
    doc.code(
        """NEXT_PUBLIC_CLOUDBASE_ENV_ID=你的环境ID
NEXT_PUBLIC_CLOUDBASE_REGION=ap-shanghai
NEXT_PUBLIC_CLOUDBASE_PUBLISHABLE_KEY=你的publishable_key"""
    )

    doc.heading("步骤 2：配置角色白名单", 3)
    doc.body(
        "学生账号不需要白名单；维修员和管理员可使用邮箱或用户名映射。多个值用逗号分隔："
    )
    doc.code(
        """CLOUDBASE_ADMIN_EMAILS=
CLOUDBASE_TECHNICIAN_EMAILS=
CLOUDBASE_ADMIN_USERNAMES=admin
CLOUDBASE_TECHNICIAN_USERNAMES=tech"""
    )
    doc.body(
        "白名单只负责分配角色，不会自动创建账号。先在登录页或 CloudBase 控制台完成注册，"
        "再把对应邮箱/用户名写入白名单，最后重新登录验证角色。"
    )

    doc.heading("6.4 在线部署时的 API 导入", 2)
    doc.steps(
        [
            "进入 Vercel / CloudBase / 其他 Node.js 托管平台的项目设置。",
            "打开 Environment Variables，将 `.env.local` 中同名变量逐条添加到生产环境。",
            "确认生产环境未开启匿名登录；工作人员白名单只配置必要账号。",
            "重新部署项目，确保新的环境变量在构建和运行进程中生效。",
            "访问 `/login` 与 `/diagnosis` 完成登录、问诊与工单闭环验证。",
        ]
    )

    doc.heading("6.5 安全与常见问题", 2)
    doc.table(
        ["现象", "原因", "处理方法"],
        [
            ["AI 一直显示本地降级结果", "未配置 Key 或 Key 无效", "检查 .env.local 与重启服务"],
            ["修改 .env.local 不生效", "进程启动时已读取旧环境变量", "停止并重新运行 npm start"],
            ["维修员登录后仍是学生", "邮箱/用户名未加入服务端白名单", "更新白名单并重新登录"],
            ["401 / token 校验失败", "CloudBase access token 无效或过期", "退出后重新登录并检查环境 ID"],
            ["Git 出现密钥风险", ".env.local 被强制加入版本控制", "移除暂存、轮换密钥，保持 .gitignore 生效"],
        ],
        widths=[4.5, 5.2, 6.9],
        font_size=8.7,
    )

    doc.heading("7. 安装运行与部署验证", 1)
    doc.heading("7.1 本地运行", 2)
    doc.code(
        """npm ci
npm run typecheck
npm test
npm run build
npm start -- -p 3000"""
    )
    doc.heading("7.2 测试与质量结果", 2)
    doc.table(
        ["检查项", "内容", "结果"],
        [
            ["类型检查", "tsc --noEmit，TypeScript 严格模式", "通过"],
            ["自动化测试", "知识召回、RAG、错误码、工单规则、CloudBase 鉴权", "21 / 21 通过"],
            ["生产构建", "Next.js 15.5.31 生产构建", "通过"],
            ["依赖审计", "npm audit", "0 个已知漏洞"],
            ["持续集成", "GitHub Actions 类型检查、测试、构建", "成功"],
        ],
        widths=[3.2, 9.2, 4.2],
    )
    doc.heading("7.3 部署建议", 2)
    doc.bullets(
        [
            "使用 HTTPS 或 localhost，保证 PWA 与 Service Worker 正常工作。",
            "将环境变量配置在部署平台，不要把 `.env.local` 上传到仓库。",
            "当前 JSON 工单适合赛事演示和单机部署，生产环境应接入持久化数据库。",
            "正式上线应增加请求限流、操作审计、备份恢复和监控告警。",
        ]
    )

    doc.heading("8. 应用价值与总结展望", 1)
    doc.heading("8.1 应用价值", 2)
    doc.bullets(
        [
            "对学生：降低故障描述门槛，减少重复报修与误操作风险。",
            "对维修员：出发前掌握关键信息，现场少问一遍，并保留同一条处理链路。",
            "对学校：直接获得真实工单状态、超时、完成率与高频故障数据。",
            "对校园知识沉淀：故障知识与维修资料可持续维护，形成可复用的服务资产。",
        ]
    )
    doc.heading("8.2 后续规划", 2)
    doc.bullets(
        [
            "接入学校统一身份认证和生产级数据库，完善 RBAC 与审计日志。",
            "建设知识库后台、版本审核、真实向量数据库与 RAG 质量评测集。",
            "扩展图片 OCR、维修排班、备件库存、通知与 SLA。",
            "建设自动化 E2E、压力测试、模型成本监控与公网在线演示。",
        ]
    )
    doc.heading("8.3 总结", 2)
    doc.body(
        "“校园电脑管家”的核心不是堆叠功能，而是把学生的一句模糊描述转化为"
        "一张可追踪、可协作、可确认的标准工单。系统以“诊断即工单”和"
        "“一次采集、三方复用”为主线，让 AI 真正进入校园服务流程，"
        "在保证可解释、可降级和权限边界的前提下，提升学生、维修员和管理员的协作效率。"
    )

    doc.heading("9. 团队信息", 1)
    doc.table(
        ["项目", "信息"],
        [
            ["团队名称", "WAB（Web Aid Buddy）"],
            ["所属学院", "信息工程学院"],
            ["团队成员", "李永浩、许智宽、刘育贤"],
            ["参赛赛项", "第九届传智杯全国大学生数智创新与 AI 应用大赛 · AI WEB 网页开发挑战赛（团队赛）"],
            ["项目仓库", "https://github.com/rzdx-lyh/campus-computer-care"],
        ],
        widths=[3.3, 13.3],
    )
    doc.body(
        "团队共同完成需求分析、产品定义、界面设计、前后端开发、AI 知识库整理、"
        "自动化测试、演示视频与提交文档制作。"
    )

    doc.heading("附录 A 页面与 API 清单", 1)
    doc.table(
        ["页面 / API", "作用"],
        [
            ["/", "首页、主流程说明与功能入口"],
            ["/login", "CloudBase 统一登录、注册与找回密码"],
            ["/diagnosis", "AI 多轮问诊、证据、结构化结果与一键转工单"],
            ["/checkup", "可选的浏览器设备信息补充"],
            ["/graph", "10 类故障、25 条本地知识图谱"],
            ["/tickets/new、/tickets", "工单提交、我的工单、确认、退回与评价"],
            ["/technician、/technician/library", "维修工作台与特供资料库"],
            ["/admin", "实时看板、积压/超时提醒与 CSV 导出"],
            ["POST /api/diagnose", "多轮问诊与结构化诊断"],
            ["POST /api/repair-advice", "按需生成维修建议"],
            ["GET/POST/PATCH /api/tickets", "共享工单读取、创建与状态流转"],
            ["GET /api/auth/session", "校验 CloudBase token 并返回服务端角色"],
        ],
        widths=[6.2, 10.4],
        font_size=8.8,
    )

    doc.heading("附录 B 环境变量模板", 1)
    doc.code(
        """DEEPSEEK_API_KEY=
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
DEEPSEEK_WEB_SEARCH=false

NEXT_PUBLIC_CLOUDBASE_ENV_ID=
NEXT_PUBLIC_CLOUDBASE_REGION=ap-shanghai
NEXT_PUBLIC_CLOUDBASE_PUBLISHABLE_KEY=

CLOUDBASE_ADMIN_EMAILS=
CLOUDBASE_TECHNICIAN_EMAILS=
CLOUDBASE_ADMIN_USERNAMES=admin
CLOUDBASE_TECHNICIAN_USERNAMES=tech"""
    )
    doc.body(
        "以上变量与根目录 `.env.example` 保持一致；请复制为 `.env.local` 后填写，"
        "不要将真实密钥提交到 GitHub。"
    )


def update_word_fields_and_export_pdf() -> None:
    import win32com.client

    word = win32com.client.DispatchEx("Word.Application")
    word.Visible = False
    word.DisplayAlerts = 0
    try:
        document = word.Documents.Open(str(DOCX_PATH))
        document.Repaginate()
        for index in range(1, document.Fields.Count + 1):
            try:
                document.Fields.Item(index).Update()
            except Exception:
                pass
        for index in range(1, document.TablesOfContents.Count + 1):
            document.TablesOfContents.Item(index).Update()
        document.Repaginate()
        document.Save()
        document.ExportAsFixedFormat(
            str(PDF_PATH),
            17,
            False,
            0,
            0,
            1,
            1,
            0,
            True,
            True,
            1,
            True,
            True,
            False,
        )
        document.Close(-1)
    finally:
        word.Quit()


def main() -> None:
    doc = IntroDocument()
    build_cover(doc)
    add_toc(doc)
    build_content(doc)
    DOCX_PATH.parent.mkdir(parents=True, exist_ok=True)
    doc.doc.save(str(DOCX_PATH))
    update_word_fields_and_export_pdf()
    print(f"DOCX: {DOCX_PATH}")
    print(f"PDF: {PDF_PATH}")


if __name__ == "__main__":
    main()
