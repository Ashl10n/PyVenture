# Image untuk deploy (mis. Render free, runtime "Docker", Root Directory = Backend).
# Docker di sini hanya untuk MENGEMAS backend + python; kode user dijalankan oleh
# sandbox bawaan (internal/learning/sandbox_boot.py), bukan oleh Docker.

FROM golang:1.26 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/pyventure .

FROM python:3.12-slim
# Image resmi python membuang file .pyc stdlib, dan kode user (user "nobody") tidak
# bisa menulisnya kembali -> tiap run mengompilasi ulang modul stdlib. Dikompilasi
# sekali di sini supaya start interpreter cepat di CPU kecil.
RUN python3 -m compileall -q /usr/local/lib/python3.12 || true
# Server sengaja berjalan sebagai root di dalam container: runner memakai hak itu
# untuk menurunkan proses kode user ke user "nobody", sehingga kode user tidak
# bisa membaca environment (secret) milik server.
COPY --from=build /out/pyventure /usr/local/bin/pyventure
ENV APP_ENV=production \
    PYTHON_BIN=python3 \
    PORT=8080
EXPOSE 8080
CMD ["pyventure"]
