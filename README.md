# 三磚益智改版專案 game

- 源自三磚益智 v1.75.0，2026-12-18 分家。UI 全面改版（換裝＋新功能）在此專案進行。
- 線上站：https://yyh-tgsh.github.io/game/（repo YYH-TGSH/game，部署目錄 site/，單檔 index.html）
- 舊專案完整保留不動：原始碼 ~/workspace/platform/ 與四款 *-site/、部署樹 ~/workspace/platform-site/、repo YYH-TGSH/puzzle、線上站 https://yyh-tgsh.github.io/puzzle/
- 回復方式：舊站原封不動，直接用舊網址即可，不需回復檔案。
- 版號延續 v1.75.0 線，改版批次 v1.76.0 起逐批 minor+1。
- 目錄：platform/（殼＋build 工具鏈）、sudoku-site/、hashi-site/、mines-site/、akari-site/（四款原始碼）、boottest/（測試）、reference/（Stitch 設計參考包）、site/（部署樹）。
- 建置：cd platform && python3 build.py --site（輸出至 ../site）
