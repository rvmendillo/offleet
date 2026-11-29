import java.util.*;
// EXPECT: compile error
public class E09StaticCtx {
    int inst() { return 1; } static int f() { return inst(); }
    public static void main(String[] args) { }
}
