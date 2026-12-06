# MahaOS & `mahac` — Technical Architecture Report

**Author:** Samar Aditya (`thedarkxh`)  
**Repository:** [github.com/thedarkxh/MahaOS](https://github.com/thedarkxh/MahaOS)  
**Target:** x86_64 Long Mode Bare-Metal Kernel + Linux `ELF64` Compiler

---

## 1. System Overview

**MahaOS** combines a custom, zero-dependency systems language compiler (`mahac`) with a 64-bit bare-metal kernel (`kernel.maha`) and two-stage bootloader (`boot.s`, `stage2.s`):

1. **Pure-Python Machine Code Compiler (`compiler/`):** Lexes UTF-8 `.maha` source (supporting intermixed **Russian** and **English** keywords), constructs typed AST nodes via recursive-descent parsing, lowers expressions and hardware intrinsics directly into little-endian x86_64 opcodes, and packs standalone `ET_EXEC` `ELF64` binaries (`PT_LOAD`) without GCC, Clang, or LLVM.
2. **Two-Stage x86_64 Bootloader (`boot/`):** Stage 1 (`0x7C00`, 512 bytes) loads sectors via BIOS `int 0x13` and verifies `CPUID` Long Mode support; Stage 2 sets up a 64-bit GDT, 4-level identity paging (`PML4` → `PDPT` → `PD`), and `MSR_LSTAR` `syscall` dispatch.
3. **Bare-Metal Kernel (`kernel/kernel.maha`):** Drives COM1 UART, VGA text console, primary ATA PIO block I/O (`MAHAFS` at LBA 500), PIT timer, PS/2 mouse/keyboard, 8254 PC speaker tones, Realtek `RTL8139` PCI NIC packets (ARP/IPv4/ICMP/UDP), and a Bochs BGA `1024×768×32bpp` Linear Framebuffer GUI compositor.

---

## 2. Compiler Pipeline (`compiler/`)

| Module | Responsibility |
| :--- | :--- |
| `lexer.py` | Bilingual Russian/English keyword tokenization, comments, hex/char/string escapes |
| `parser.py` & `ast_nodes.py` | Recursive-descent parser building typed function, loop, pointer & intrinsic ASTs |
| `codegen.py` | Direct x86_64 machine-code emitter, `.rodata` string deduplication, call/reloc patching |
| `elf.py` | 64-byte `Elf64_Ehdr` + 56-byte `Elf64_Phdr` binary packager |
| `mahac.py` | CLI supporting `-f elf`, `-f bin`, `--base`, and `--stats` |

---

## 3. Honest Engineering Boundaries

* **Verified Hardware/Compiler Execution:** `mahac` compiles `kernel.maha` (`~210 KB` flat binary) and standalone Linux `ELF64` executables (`collatz.maha`, `hello.maha`, `privet.maha`, `core.maha`) directly runnable on x86_64 Linux. The bootloader and kernel drive QEMU's BGA LFB, ATA PIO, PS/2, PIT, and RTL8139 interfaces directly.
* **Prototyped Subsystems:** Windowed desktop demos such as the Firefox-styled documentation viewer and `.sendto_tor_socks5` loopback handler in `boot/stage2.s` are in-kernel UI & syscall prototypes rather than upstream Mozilla Gecko or Tor relay codebases.
