B=https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master
grep -E "^Assets/Avatars/[A-Za-z]*/(Female_Adult_04|Female_Adult_07|Female_Adult_12|Sports_Female_02|Male_Adult_05|Male_Adult_10|Male_Adult_17|Delivery_Male_01|Wood_Male_01)/" liste.txt | grep -v "facial\|specular\|wrinkle\|shader\|\.mat\|\.meta" > a.txt
grep -E "/(f_walk_neutral_0[1-3]|m_walk_neutral_0[1-3]|f_walk_stroll_01|m_walk_stroll_01|[fm]_wave_0[12]|[fm]_idle_neutral_01|[fm]_idle_look_around_01|f_idle_breathe_01|m_idle_breathe_01)\.max\.fbx" liste.txt | grep -v motextr_xyz >> a.txt
mkdir -p d; xargs -P 12 -I{} sh -c 'curl -sfL "'$B'/{}" -o "d/$(basename {})"' < a.txt
