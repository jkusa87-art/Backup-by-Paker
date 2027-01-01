; Instalator „Backup by Paker” – NSIS 3, kodowanie UTF-8
Unicode true
ManifestDPIAware true
!define APPNAME "Backup by Paker"
!define EXE "Backup by Paker.exe"
!ifndef VERSION
  !define VERSION "0.1.23"
!endif
!ifndef SRCDIR
  !define SRCDIR "dist\win-unpacked"
!endif
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerBackup"

!ifdef LEGACY ; 32 bity, Windows 7 i nowsze
OutFile "Backup-Windows7.exe"
InstallDir "$PROGRAMFILES32\Backup by Paker"
!else
OutFile "Backup-Setup-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\Backup by Paker"
!endif
InstallDirRegKey HKLM "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Instalator ${APPNAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 PakerSoft (pakersoft.com) – licencja GPL v3"
VIAddVersionKey "CompanyName" "Paker"

!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!ifdef LEGACY
  !include "WinVer.nsh"
!endif
!include "nsDialogs.nsh"
!include "skroty.nsh"
!include "wznowienie.nsh"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\Paker\Backup"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"

!define MUI_WELCOMEPAGE_TITLE "$(T_WELCOME)"
!ifdef LEGACY
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)$\r$\n$\r$\n$(T_WIN7)"
!else
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)"
!endif

!define MUI_PAGE_CUSTOMFUNCTION_SHOW WelcomeAnimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WelcomeAnimLeave
!insertmacro MUI_PAGE_WELCOME
Page custom LangPageShow LangPageLeave

; ───── animowany ekran powitalny (4 klatki, kolejność tam i z powrotem) ─────
Var AnimIdx
Var AnimImg
Function WelcomeAnimShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-1.bmp"
  File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-2.bmp"
  File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-3.bmp"
  File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-4.bmp"
  StrCpy $AnimIdx 0
  StrCpy $AnimImg ""
  ; Play only when Windows allows client-area animation.
  Push $0
  Push $1
  System::Call 'user32::SystemParametersInfoW(i 0x1042, i 0, *i .r0, i 0)i.r1'
  ${If} $1 != 0
  ${AndIf} $0 != 0
    ${NSD_CreateTimer} WelcomeAnimTick 200
  ${EndIf}
  Pop $1
  Pop $0
FunctionEnd
Function WelcomeAnimTick
  Push $0
  IntOp $AnimIdx $AnimIdx + 1
  ${If} $AnimIdx >= 6
    ${NSD_KillTimer} WelcomeAnimTick
    StrCpy $AnimIdx 0
  ${EndIf}
  ${If} $AnimIdx > 3
    IntOp $0 7 - $AnimIdx
  ${Else}
    IntOp $0 $AnimIdx + 1
  ${EndIf}
  ${If} $AnimImg != ""
    ${NSD_FreeImage} $AnimImg
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.WelcomePage.Image "$PLUGINSDIR\wa$0.bmp" $AnimImg
  Pop $0
FunctionEnd
Function WelcomeAnimLeave
  ${NSD_KillTimer} WelcomeAnimTick
FunctionEnd

!insertmacro MUI_PAGE_LICENSE "license.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$(T_FINISH)"
!define MUI_FINISHPAGE_TEXT "$(T_FINISH_TEXT)"
!define MUI_FINISHPAGE_RUN ""
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!define MUI_FINISHPAGE_RUN_FUNCTION RunAsUser
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishImgShow
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!define LP_FULL
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Dutch"
!insertmacro MUI_LANGUAGE "Czech"
!insertmacro MUI_LANGUAGE "Slovak"
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "SimpChinese"
!include "langpage.nsh"
!ifdef LEGACY
  !include "win7.nsh"
!endif
!insertmacro MUI_RESERVEFILE_LANGDLL

LangString APPTITLE ${LANG_POLISH} "Backup by Paker"
LangString T_WELCOME ${LANG_POLISH} "Backup by Paker"
LangString T_WELCOME_TEXT ${LANG_POLISH} "Kopie zapasowe plików i folderów: przyrostowe kopiowanie tylko zmian, weryfikacja sum kontrolnych, przywracanie i dziennik. Na Androidzie i w przeglądarce: archiwum ZIP wybranych plików.$\r$\n$\r$\nProgram niczego nie wysyła z Twojego komputera – kopie trafiają tylko tam, gdzie je wskażesz."
LangString T_FINISH_TEXT ${LANG_POLISH} "Backup by Paker jest zainstalowany.$\r$\n$\r$\nProgram niczego nie wysyła z Twojego komputera – kopie trafiają tylko tam, gdzie je wskażesz."
LangString T_RUN ${LANG_POLISH} "Uruchom Backup by Paker"
LangString M_SHORTCUT ${LANG_POLISH} "zabezpieczy Twoje pliki"
LangString APPTITLE ${LANG_ENGLISH} "Backup by Paker"
LangString T_WELCOME ${LANG_ENGLISH} "Backup by Paker"
LangString T_WELCOME_TEXT ${LANG_ENGLISH} "Backups of files and folders: incremental copying of changes only, checksum verification, restore and a log. On Android and in the browser: a ZIP archive of chosen files.$\r$\n$\r$\nThe program sends nothing from your computer – backups go only where you point them."
LangString T_FINISH_TEXT ${LANG_ENGLISH} "Backup by Paker is installed.$\r$\n$\r$\nThe program sends nothing from your computer – backups go only where you point them."
LangString T_RUN ${LANG_ENGLISH} "Run Backup by Paker"
LangString M_SHORTCUT ${LANG_ENGLISH} "keeps your files safe"
LangString APPTITLE ${LANG_GERMAN} "Datensicherung by Paker"
LangString T_WELCOME ${LANG_GERMAN} "Datensicherung by Paker"
LangString T_WELCOME_TEXT ${LANG_GERMAN} "Sicherungen von Dateien und Ordnern: inkrementelles Kopieren nur der Änderungen, Prüfsummenprüfung, Wiederherstellung und Protokoll. Unter Android und im Browser: ZIP-Archiv ausgewählter Dateien.$\r$\n$\r$\nDas Programm sendet nichts von Ihrem Computer – Sicherungen landen nur dort, wo Sie es festlegen."
LangString T_FINISH_TEXT ${LANG_GERMAN} "Datensicherung by Paker wurde installiert.$\r$\n$\r$\nDas Programm sendet nichts von Ihrem Computer – Sicherungen landen nur dort, wo Sie es festlegen."
LangString T_RUN ${LANG_GERMAN} "Datensicherung by Paker starten"
LangString M_SHORTCUT ${LANG_GERMAN} "sichert Ihre Dateien"
LangString APPTITLE ${LANG_FRENCH} "Sauvegarde by Paker"
LangString T_WELCOME ${LANG_FRENCH} "Sauvegarde by Paker"
LangString T_WELCOME_TEXT ${LANG_FRENCH} "Sauvegardes de fichiers et de dossiers : copie incrémentielle des seules modifications, vérification des sommes de contrôle, restauration et journal. Sur Android et dans le navigateur : archive ZIP des fichiers choisis.$\r$\n$\r$\nLe programme n’envoie rien depuis votre ordinateur – les sauvegardes vont uniquement où vous l’indiquez."
LangString T_FINISH_TEXT ${LANG_FRENCH} "Sauvegarde by Paker est installé.$\r$\n$\r$\nLe programme n’envoie rien depuis votre ordinateur – les sauvegardes vont uniquement où vous l’indiquez."
LangString T_RUN ${LANG_FRENCH} "Lancer Sauvegarde by Paker"
LangString M_SHORTCUT ${LANG_FRENCH} "protège vos fichiers"
LangString APPTITLE ${LANG_SPANISH} "Copia de seguridad by Paker"
LangString T_WELCOME ${LANG_SPANISH} "Copia de seguridad by Paker"
LangString T_WELCOME_TEXT ${LANG_SPANISH} "Copias de seguridad de archivos y carpetas: copia incremental solo de los cambios, verificación de sumas de comprobación, restauración y registro. En Android y en el navegador: archivo ZIP de los archivos elegidos.$\r$\n$\r$\nEl programa no envía nada desde tu equipo: las copias van solo adonde tú indiques."
LangString T_FINISH_TEXT ${LANG_SPANISH} "Copia de seguridad by Paker está instalado.$\r$\n$\r$\nEl programa no envía nada desde tu equipo: las copias van solo adonde tú indiques."
LangString T_RUN ${LANG_SPANISH} "Ejecutar Copia de seguridad by Paker"
LangString M_SHORTCUT ${LANG_SPANISH} "protege tus archivos"
LangString APPTITLE ${LANG_ITALIAN} "Backup by Paker"
LangString T_WELCOME ${LANG_ITALIAN} "Backup by Paker"
LangString T_WELCOME_TEXT ${LANG_ITALIAN} "Backup di file e cartelle: copia incrementale delle sole modifiche, verifica dei checksum, ripristino e registro. Su Android e nel browser: archivio ZIP dei file scelti.$\r$\n$\r$\nIl programma non invia nulla dal computer: i backup vanno solo dove indichi."
LangString T_FINISH_TEXT ${LANG_ITALIAN} "Backup by Paker è installato.$\r$\n$\r$\nIl programma non invia nulla dal computer: i backup vanno solo dove indichi."
LangString T_RUN ${LANG_ITALIAN} "Avvia Backup by Paker"
LangString M_SHORTCUT ${LANG_ITALIAN} "mette al sicuro i tuoi file"
LangString APPTITLE ${LANG_PORTUGUESEBR} "Backup by Paker"
LangString T_WELCOME ${LANG_PORTUGUESEBR} "Backup by Paker"
LangString T_WELCOME_TEXT ${LANG_PORTUGUESEBR} "Backups de arquivos e pastas: cópia incremental apenas das alterações, verificação de checksums, restauração e registro. No Android e no navegador: arquivo ZIP dos arquivos escolhidos.$\r$\n$\r$\nO programa não envia nada do seu computador – os backups vão só para onde você indicar."
LangString T_FINISH_TEXT ${LANG_PORTUGUESEBR} "Backup by Paker foi instalado.$\r$\n$\r$\nO programa não envia nada do seu computador – os backups vão só para onde você indicar."
LangString T_RUN ${LANG_PORTUGUESEBR} "Executar Backup by Paker"
LangString M_SHORTCUT ${LANG_PORTUGUESEBR} "protege seus arquivos"
LangString APPTITLE ${LANG_DUTCH} "Back-up by Paker"
LangString T_WELCOME ${LANG_DUTCH} "Back-up by Paker"
LangString T_WELCOME_TEXT ${LANG_DUTCH} "Back-ups van bestanden en mappen: incrementeel alleen wijzigingen kopiëren, controle van controlesommen, herstel en logboek. Op Android en in de browser: ZIP-archief van gekozen bestanden.$\r$\n$\r$\nHet programma verzendt niets van uw computer – back-ups gaan alleen waar u ze heen wijst."
LangString T_FINISH_TEXT ${LANG_DUTCH} "Back-up by Paker is geïnstalleerd.$\r$\n$\r$\nHet programma verzendt niets van uw computer – back-ups gaan alleen waar u ze heen wijst."
LangString T_RUN ${LANG_DUTCH} "Back-up by Paker starten"
LangString M_SHORTCUT ${LANG_DUTCH} "beveiligt uw bestanden"
LangString APPTITLE ${LANG_CZECH} "Záloha by Paker"
LangString T_WELCOME ${LANG_CZECH} "Záloha by Paker"
LangString T_WELCOME_TEXT ${LANG_CZECH} "Zálohy souborů a složek: přírůstkové kopírování jen změn, ověření kontrolních součtů, obnova a protokol. Na Androidu a v prohlížeči: archiv ZIP vybraných souborů.$\r$\n$\r$\nProgram z vašeho počítače nic neodesílá – zálohy jdou jen tam, kam je nasměrujete."
LangString T_FINISH_TEXT ${LANG_CZECH} "Záloha by Paker je nainstalován.$\r$\n$\r$\nProgram z vašeho počítače nic neodesílá – zálohy jdou jen tam, kam je nasměrujete."
LangString T_RUN ${LANG_CZECH} "Spustit Záloha by Paker"
LangString M_SHORTCUT ${LANG_CZECH} "zabezpečí vaše soubory"
LangString APPTITLE ${LANG_SLOVAK} "Záloha by Paker"
LangString T_WELCOME ${LANG_SLOVAK} "Záloha by Paker"
LangString T_WELCOME_TEXT ${LANG_SLOVAK} "Zálohy súborov a priečinkov: prírastkové kopírovanie len zmien, overenie kontrolných súčtov, obnova a protokol. Na Androide a v prehliadači: archív ZIP vybraných súborov.$\r$\n$\r$\nProgram z vášho počítača nič neodosiela – zálohy idú len tam, kam ich nasmerujete."
LangString T_FINISH_TEXT ${LANG_SLOVAK} "Záloha by Paker je nainštalovaný.$\r$\n$\r$\nProgram z vášho počítača nič neodosiela – zálohy idú len tam, kam ich nasmerujete."
LangString T_RUN ${LANG_SLOVAK} "Spustiť Záloha by Paker"
LangString M_SHORTCUT ${LANG_SLOVAK} "zabezpečí vaše súbory"
LangString APPTITLE ${LANG_UKRAINIAN} "Резервні копії by Paker"
LangString T_WELCOME ${LANG_UKRAINIAN} "Резервні копії by Paker"
LangString T_WELCOME_TEXT ${LANG_UKRAINIAN} "Резервні копії файлів і папок: інкрементне копіювання лише змін, перевірка контрольних сум, відновлення та журнал. На Android і в браузері: ZIP-архів вибраних файлів.$\r$\n$\r$\nПрограма нічого не надсилає з вашого комп’ютера – копії потрапляють лише туди, куди ви вкажете."
LangString T_FINISH_TEXT ${LANG_UKRAINIAN} "Резервні копії by Paker встановлено.$\r$\n$\r$\nПрограма нічого не надсилає з вашого комп’ютера – копії потрапляють лише туди, куди ви вкажете."
LangString T_RUN ${LANG_UKRAINIAN} "Запустити Резервні копії by Paker"
LangString M_SHORTCUT ${LANG_UKRAINIAN} "збереже ваші файли"
LangString APPTITLE ${LANG_RUSSIAN} "Резервное копирование by Paker"
LangString T_WELCOME ${LANG_RUSSIAN} "Резервное копирование by Paker"
LangString T_WELCOME_TEXT ${LANG_RUSSIAN} "Резервные копии файлов и папок: инкрементальное копирование только изменений, проверка контрольных сумм, восстановление и журнал. На Android и в браузере: ZIP-архив выбранных файлов.$\r$\n$\r$\nПрограмма ничего не отправляет с вашего компьютера – копии попадают только туда, куда вы укажете."
LangString T_FINISH_TEXT ${LANG_RUSSIAN} "Резервное копирование by Paker установлен.$\r$\n$\r$\nПрограмма ничего не отправляет с вашего компьютера – копии попадают только туда, куда вы укажете."
LangString T_RUN ${LANG_RUSSIAN} "Запустить Резервное копирование by Paker"
LangString M_SHORTCUT ${LANG_RUSSIAN} "сохранит ваши файлы"
LangString APPTITLE ${LANG_TURKISH} "Yedekleme by Paker"
LangString T_WELCOME ${LANG_TURKISH} "Yedekleme by Paker"
LangString T_WELCOME_TEXT ${LANG_TURKISH} "Dosya ve klasör yedekleri: yalnızca değişiklikleri kopyalayan artımlı yedekleme, sağlama toplamı doğrulaması, geri yükleme ve günlük. Android’de ve tarayıcıda: seçilen dosyaların ZIP arşivi.$\r$\n$\r$\nProgram bilgisayarınızdan hiçbir şey göndermez – yedekler yalnızca belirttiğiniz yere gider."
LangString T_FINISH_TEXT ${LANG_TURKISH} "Yedekleme by Paker yüklendi.$\r$\n$\r$\nProgram bilgisayarınızdan hiçbir şey göndermez – yedekler yalnızca belirttiğiniz yere gider."
LangString T_RUN ${LANG_TURKISH} "Yedekleme by Paker uygulamasını çalıştır"
LangString M_SHORTCUT ${LANG_TURKISH} "dosyalarınızı korur"
LangString APPTITLE ${LANG_SIMPCHINESE} "备份 by Paker"
LangString T_WELCOME ${LANG_SIMPCHINESE} "备份 by Paker"
LangString T_WELCOME_TEXT ${LANG_SIMPCHINESE} "文件和文件夹备份：仅复制更改的增量备份、校验和验证、还原与日志。Android 和浏览器中：所选文件的 ZIP 压缩包。$\r$\n$\r$\n程序不会从你的电脑发送任何内容——备份只会保存到你指定的位置。"
LangString T_FINISH_TEXT ${LANG_SIMPCHINESE} "备份 by Paker 已安装。$\r$\n$\r$\n程序不会从你的电脑发送任何内容——备份只会保存到你指定的位置。"
LangString T_RUN ${LANG_SIMPCHINESE} "运行 备份 by Paker"
LangString M_SHORTCUT ${LANG_SIMPCHINESE} "保护你的文件"
Name "$(APPTITLE)"
BrandingText "$(APPTITLE) ${VERSION}"
LangString T_FINISH ${LANG_POLISH} "Gotowe"
LangString T_FINISH ${LANG_ENGLISH} "Done"
LangString M_X64 ${LANG_POLISH} "Ten program wymaga 64-bitowego Windows 10 lub 11."
LangString M_X64 ${LANG_ENGLISH} "This program requires 64-bit Windows 10 or 11."

LangString T_FINISH ${LANG_GERMAN} "Fertig"
LangString M_X64 ${LANG_GERMAN} "Dieses Programm benötigt Windows 10 oder 11 (64 Bit)."
LangString T_FINISH ${LANG_FRENCH} "Terminé"
LangString M_X64 ${LANG_FRENCH} "Ce programme nécessite Windows 10 ou 11 en 64 bits."
LangString T_FINISH ${LANG_SPANISH} "Listo"
LangString M_X64 ${LANG_SPANISH} "Este programa requiere Windows 10 u 11 de 64 bits."
LangString T_FINISH ${LANG_ITALIAN} "Fine"
LangString M_X64 ${LANG_ITALIAN} "Questo programma richiede Windows 10 o 11 a 64 bit."
LangString T_FINISH ${LANG_PORTUGUESEBR} "Concluído"
LangString M_X64 ${LANG_PORTUGUESEBR} "Este programa requer Windows 10 ou 11 de 64 bits."
LangString T_FINISH ${LANG_DUTCH} "Klaar"
LangString M_X64 ${LANG_DUTCH} "Dit programma vereist 64-bits Windows 10 of 11."
LangString T_FINISH ${LANG_CZECH} "Hotovo"
LangString M_X64 ${LANG_CZECH} "Tento program vyžaduje 64bitový Windows 10 nebo 11."
LangString T_FINISH ${LANG_SLOVAK} "Hotovo"
LangString M_X64 ${LANG_SLOVAK} "Tento program vyžaduje 64-bitový Windows 10 alebo 11."
LangString T_FINISH ${LANG_UKRAINIAN} "Готово"
LangString M_X64 ${LANG_UKRAINIAN} "Для програми потрібна 64-бітна Windows 10 або 11."
LangString T_FINISH ${LANG_RUSSIAN} "Готово"
LangString M_X64 ${LANG_RUSSIAN} "Для программы нужна 64-разрядная Windows 10 или 11."
LangString T_FINISH ${LANG_TURKISH} "Bitti"
LangString M_X64 ${LANG_TURKISH} "Bu program 64 bit Windows 10 veya 11 gerektirir."
LangString T_FINISH ${LANG_SIMPCHINESE} "完成"
LangString M_X64 ${LANG_SIMPCHINESE} "本程序需要 64 位 Windows 10 或 11。"

; Uruchomienie programu na koncie użytkownika (bez uprawnień administratora) – przez Eksploratora.
Function RunAsUser
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
FunctionEnd

Var FinImg
Function FinishImgShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\fin.bmp" "welcome.bmp"
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\fin.bmp" $FinImg
FunctionEnd

Section "Program" SecMain
  SectionIn RO
  SetShellVarContext all
  ; zamknij działającą wersję (aktualizacja)
  !insertmacro PakerZapiszPrace "Backup by Paker"
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 400
  ; folder instalacji zawsze kończy się na „Backup by Paker” – odinstalowanie nie usunie cudzych plików
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "Backup by Paker"
    StrCpy $INSTDIR "$INSTDIR\Backup by Paker"
  ${EndIf}
!ifdef LEGACY
  !insertmacro PakerInnaKopia "${UNINSTKEY}"
!endif
  SetOutPath "$INSTDIR"
  ; stary interfejs usuwany, by nie zostały nieużywane pliki po aktualizacji
  Delete "$INSTDIR\Uninstall Backup by Paker.exe"
  Delete "$DESKTOP\Backup by Paker.lnk"
  File /r /x "*.pdb" "${SRCDIR}\*.*"
  File "license.txt"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"

  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}" "" "$INSTDIR\${EXE}"
  Delete "$SMPROGRAMS\Back-up by Paker.lnk"
  Delete "$SMPROGRAMS\Backup by Paker.lnk"
  Delete "$SMPROGRAMS\Copia de seguridad by Paker.lnk"
  Delete "$SMPROGRAMS\Datensicherung by Paker.lnk"
  Delete "$SMPROGRAMS\Sauvegarde by Paker.lnk"
  Delete "$SMPROGRAMS\Yedekleme by Paker.lnk"
  Delete "$SMPROGRAMS\Záloha by Paker.lnk"
  Delete "$SMPROGRAMS\Резервное копирование by Paker.lnk"
  Delete "$SMPROGRAMS\Резервні копії by Paker.lnk"
  Delete "$SMPROGRAMS\备份 by Paker.lnk"
  Delete "$SMPROGRAMS\Backup by Paker.lnk"
  CreateShortCut "$SMPROGRAMS\$(APPTITLE).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"

  WriteRegStr HKLM "${UNINSTKEY}" "DisplayName" "$(APPTITLE)"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINSTKEY}" "Publisher" "pakersoft.com"
  WriteRegStr HKLM "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKLM "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINSTKEY}" "EstimatedSize" "$0"

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

; po cichej aktualizacji z programu (/S /RUN) – uruchom nową wersję na koncie użytkownika
Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  ${IfNot} ${Errors}
    Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
  ${EndIf}
FunctionEnd

Function .onInit
  Call LangParse
!ifdef LEGACY
  ${IfNot} ${AtLeastWin7}
    MessageBox MB_ICONSTOP "$(M_WIN7)"
    Abort
  ${EndIf}
  ${If} ${RunningX64} ; ten sam wpis co wydanie 64-bitowe, żeby widział go Menedżer
    SetRegView 64
  ${EndIf}
!else
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "$(M_X64)"
    Abort
  ${EndIf}
  SetRegView 64
!endif
FunctionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 300
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}"
  DeleteRegKey HKLM "Software\Paker\Backup"
  !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
  Delete "$SMPROGRAMS\Back-up by Paker.lnk"
  Delete "$SMPROGRAMS\Backup by Paker.lnk"
  Delete "$SMPROGRAMS\Copia de seguridad by Paker.lnk"
  Delete "$SMPROGRAMS\Datensicherung by Paker.lnk"
  Delete "$SMPROGRAMS\Sauvegarde by Paker.lnk"
  Delete "$SMPROGRAMS\Yedekleme by Paker.lnk"
  Delete "$SMPROGRAMS\Záloha by Paker.lnk"
  Delete "$SMPROGRAMS\Резервное копирование by Paker.lnk"
  Delete "$SMPROGRAMS\Резервні копії by Paker.lnk"
  Delete "$SMPROGRAMS\备份 by Paker.lnk"
  Delete "$SMPROGRAMS\Backup by Paker.lnk"
  !include "uninstall-files.nsh"
  Delete "$INSTDIR\license.txt"
  Delete "$INSTDIR\Odinstaluj.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKLM "${UNINSTKEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
