#!/bin/bash

read_key() {
    local key
    local old_stty_cfg
    old_stty_cfg=$(stty -g)
    stty raw -echo
    key=$(dd bs=1 count=1 2>/dev/null)
    stty "$old_stty_cfg"

    if [ "$key" = $'\x1b' ]; then
        stty raw -echo
        local next_char=$(dd bs=1 count=2 2>/dev/null)
        stty "$old_stty_cfg"
        key="${key}${next_char}"
    fi
    echo -n "$key"
}

select_menu() {
    local title="$1"
    shift
    local options=("$@")

    local cursor=0
    tput civis
    local menu_lines=$((3 + ${#options[@]} + 1))
    local first_draw=true

    while true; do
        if [ "$first_draw" = false ]; then
            printf "\033[%dA" "$menu_lines"
        fi
        first_draw=false

        echo "$title"
        echo "（矢印キー [↑/↓] で選択し、Enter で決定してください）"
        echo "-------------------------------------"

        for i in "${!options[@]}"; do
            if [ "$i" -eq "$cursor" ]; then
                printf "\r\033[K > \033[7m %s \033[0m\n" "${options[$i]}"
            else
                printf "\r\033[K   %s \n" "${options[$i]}"
            fi
        done
        echo "-------------------------------------"

        local key
        key=$(read_key)
        case "$key" in
            $'\x1b\x5b\x41')
                if [ "$cursor" -gt 0 ]; then cursor=$((cursor - 1)); fi
                ;;
            $'\x1b\x5b\x42')
                if [ "$cursor" -lt $((${#options[@]} - 1)) ]; then cursor=$((cursor + 1)); fi
                ;;
            ""|$'\x0a'|$'\x0d')
                break
                ;;
        esac
    done

    tput cnorm
    echo ""
    return "$cursor"
}

select_menu_lock() {
    local title="$1"
    local locked_var="$2"
    shift 2
    local options=("$@")

    local locked=()
    eval "locked=(\"\${$locked_var[@]}\")"
    while [ "${#locked[@]}" -lt "${#options[@]}" ]; do
        locked+=(0)
    done

    local cursor=0
    tput civis
    local menu_lines=$((3 + ${#options[@]} + 1))
    local first_draw=true

    while true; do
        if [ "$first_draw" = false ]; then
            printf "\033[%dA" "$menu_lines"
        fi
        first_draw=false

        echo "$title"
        echo "（矢印キー [↑/↓] で選択、Tab でロック切替、Enter で決定）"
        echo "-------------------------------------"

        for i in "${!options[@]}"; do
            local lock_mark=""
            if [ "${locked[$i]}" = "1" ]; then
                lock_mark="[LOCKED] "
            fi
            if [ "$i" -eq "$cursor" ]; then
                printf "\r\033[K > \033[7m %s%s \033[0m\n" "$lock_mark" "${options[$i]}"
            else
                printf "\r\033[K   %s%s \n" "$lock_mark" "${options[$i]}"
            fi
        done
        echo "-------------------------------------"

        local key
        key=$(read_key)
        case "$key" in
            $'\x1b\x5b\x41')
                if [ "$cursor" -gt 0 ]; then cursor=$((cursor - 1)); fi
                ;;
            $'\x1b\x5b\x42')
                if [ "$cursor" -lt $((${#options[@]} - 1)) ]; then cursor=$((cursor + 1)); fi
                ;;
            $'\x09')
                if [ "${locked[$cursor]}" = "1" ]; then
                    locked[$cursor]=0
                else
                    locked[$cursor]=1
                fi
                eval "$locked_var=(\"\${locked[@]}\")"
                ;;
            ""|$'\x0a'|$'\x0d')
                break
                ;;
        esac
    done

    tput cnorm
    echo ""
    return "$cursor"
}


collect_disks() {
    local seen physical raid_disks d internal

    physical=$(diskutil list -plist external physical 2>/dev/null \
        | plutil -convert json -o - -- - 2>/dev/null \
        | "$JQ_BIN" -r '.WholeDisks[]?')

    raid_disks=$(diskutil appleRAID list 2>/dev/null \
        | awk '/Device Node:/ { print $3 }')

    while IFS= read -r d; do
        [ -n "$d" ] || continue
        if diskutil list "/dev/$d" 2>/dev/null | grep -qE 'Apple_RAID(_Offline)?'; then
            continue
        fi
        seen="$seen $d "
        printf '%s\n' "$d"
    done <<< "$physical"

    while IFS= read -r d; do
        [ -n "$d" ] || continue
        case "$seen" in *" $d "*) continue ;; esac
        internal=$(diskutil info -plist "/dev/$d" 2>/dev/null \
            | plutil -extract Internal raw -o - -- - 2>/dev/null)
        [ "$internal" = "false" ] || continue
        printf '%s\n' "$d"
    done <<< "$raid_disks"
}

human_size() {
    local bytes="$1"
    awk -v b="$bytes" 'BEGIN {
        gb = b / 1000000000
        if (gb >= 1000) {
            printf "%.1fTB", gb / 1000
        } else {
            printf "%.0fGB", gb
        }
    }'
}

format_bytes_with_commas() {
    awk 'BEGIN {
        s = ARGV[1]
        result = ""
        while (length(s) > 3) {
            result = "," substr(s, length(s) - 2) result
            s = substr(s, 1, length(s) - 3)
        }
        print s result
        exit
    }' "$1"
}

plist_value() {
    local key="$1"
    local plist="$2"
    plutil -extract "$key" raw -o - "$plist" 2>/dev/null
}

fetch_disk_summary() {
    local device="$1"
    local plist="$2"
    if ! diskutil info -plist "/dev/$device" > "$plist" 2>/dev/null; then
        return 1
    fi
    local model size internal protocol block_size
    model=$(plist_value "IORegistryEntryName" "$plist")
    size=$(plist_value "TotalSize" "$plist")
    internal=$(plist_value "Internal" "$plist")
    protocol=$(plist_value "BusProtocol" "$plist")
    block_size=$(plist_value "DeviceBlockSize" "$plist")

    if [ -z "$model" ] ||
       [[ ! "$size" =~ ^[0-9]+$ ]] ||
       [ "$size" -le 0 ] ||
       [ "$internal" != "false" ] ||
       [ -z "$protocol" ] ||
       [[ ! "$block_size" =~ ^[0-9]+$ ]] ||
       [ "$block_size" -le 0 ]; then
        return 1
    fi

    printf '%s\x1f%s\x1f%s\x1f%s\n' "$model" "$size" "$protocol" "$block_size"
}

play_result_sound() {
    afplay /System/Library/Sounds/Glass.aiff >/dev/null 2>&1 || true
}

log() {
    printf '\n[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

warn() {
    printf '\n警告: %s\n' "$*" >&2
}

die() {
    printf '\nエラー: %s\n' "$*" >&2
    play_result_sound
    exit 1
}
